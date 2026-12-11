// 长跑自动玩家：纯鼠标事件推进对白，遇选项按策略选择，全程写日志。
// 用法: node tools/autoplay2.mjs <tag> <最大秒数> [策略0=第一 1=轮换 2=随机] [间隔ms]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9360);
const SHOT_DIR = process.cwd() + '/_shots';
const PROFILE = SHOT_DIR + '/prof' + PORT;
mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tag = process.argv[2] || 'long';
const maxSec = Number(process.argv[3] || 1800);
const policy = Number(process.argv[4] || 0);
const GAP = Number(process.argv[5] || 780);
const LOGF = SHOT_DIR + '/' + tag + '-log.txt';
const log = (l) => appendFileSync(LOGF, l + '\n');

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFILE,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', URL_,
], { stdio: 'ignore' });

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params }));
});

async function connect() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.id && pending.has(m.id)) {
            const { res, rej } = pending.get(m.id); pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
          }
        };
        return;
      }
    } catch { /* retry */ }
    await sleep(300);
  }
  throw new Error('CDP connect failed');
}

const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.text };
  return r.result?.value;
};

async function tap(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(20);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(30);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function pressText(label, exact = true) {
  const expr = "(() => { const want = " + JSON.stringify(label) + ";"
    + " const els = [...document.querySelectorAll('div,button,span,a,li')].filter(e => e.offsetParent !== null"
    + " && (e.innerText||'').trim() && (e.innerText||'').trim().length < 40"
    + " && (" + (exact ? "(e.innerText||'').trim() === want" : "(e.innerText||'').trim().includes(want)") + "));"
    + " if (!els.length) return null;"
    + " els.sort((a,b) => a.children.length - b.children.length);"
    + " els[0].click(); return true; })()";
  return await evaluate(expr);
}

async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(SHOT_DIR + '/' + name + '.png', Buffer.from(data, 'base64'));
}

const PROBE = `(() => {
  const vis = (e) => e && e.offsetParent !== null;
  const opts = [...document.querySelectorAll('div[class*="_Choose_item_"]')]
    .filter(e => vis(e) && e.innerText && e.innerText.trim());
  const boxEls = [...document.querySelectorAll('div[class*="_TextBox_textElement_"]')];
  const box = boxEls.length ? boxEls[boxEls.length - 1] : null;
  const bt = document.body.innerText;
  return {
    opts: opts.map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim().slice(0,60), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; }),
    text: box ? (box.innerText || '').trim().slice(0, 200) : '',
    len: bt.length,
    hasTitle: /开始游戏/.test(bt) && /继续游戏/.test(bt),
    endFlag: /重新走一遍这八天/.test(bt),
    date: (bt.match(/1937\\.12\\.\\d\\d/) || [''])[0],
  };
})()`;

(async () => {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(3200);
  log('=== start ' + new Date().toISOString() + ' tag=' + tag + ' ===');

  for (let k = 0; k < 12; k++) {
    const langOpen = await evaluate("(() => /LANGUAGE SELECT/.test(document.body.innerText))()");
    if (langOpen) {
      const p = await pressText('简体中文', true);
      log('lang pick ' + JSON.stringify(p));
      await sleep(1800);
      continue;
    }
    const st = await evaluate(PROBE);
    if (!st || st.hasTitle === false) { await sleep(700); continue; }
    const p = await pressText('开始游戏', true);
    log('start ' + JSON.stringify(p));
    await sleep(2000);
    break;
  }
  await sleep(3000);

  const t0 = Date.now();
  let pickIdx = 0, step = 0, ended = false, stuck = 0, lastLen = -1, sameLen = 0;
  const choices = [], dates = new Set();

  while ((Date.now() - t0) / 1000 < maxSec) {
    const st = await evaluate(PROBE);
    if (!st || st.__err) { await sleep(400); continue; }
    if (st.date) dates.add(st.date);

    if (st.opts.length) {
      let i = 0;
      if (policy === 1) i = pickIdx % st.opts.length;
      else if (policy === 2) i = Math.floor(Math.random() * st.opts.length);
      pickIdx++;
      const rec = st.date + ' :: ' + st.opts.map(o => o.t).join(' / ') + ' => ' + st.opts[i].t;
      choices.push(rec); log('CHOICE ' + rec);
      await sleep(350);
      await tap(st.opts[i].x, st.opts[i].y);
      await sleep(1400);
      continue;
    }

    if (st.endFlag && step > 20) { ended = true; log('ENDED at step ' + step); break; }
    if (st.hasTitle) { await sleep(700); continue; }

    if (st.len === lastLen) sameLen++; else { sameLen = 0; if (st.text) log('T' + step + ' [' + st.date + '] ' + st.text.replace(/\s+/g, ' ').slice(0, 90)); }
    lastLen = st.len;
    if (sameLen >= 3) {
      stuck++;
      await shot(tag + '-stuck-' + stuck);
      log('STUCK#' + stuck + ' at [' + st.date + '] ' + st.text.slice(0, 80));
      sameLen = 0;
    }
    await tap(790, 400);
    step++;
    await sleep(GAP);
    if (step % 200 === 0) { await shot(tag + '-s' + step); log('-- step ' + step + ' dates=' + [...dates].join(',')); }
  }

  await shot(tag + '-END');
  const fin = await evaluate("(() => document.body.innerText.replace(/\\s+/g,' ').slice(0,400))()");
  console.log(JSON.stringify({ tag, ended, steps: step, choiceCount: choices.length, stuck, dates: [...dates].sort(), final: fin.slice(0, 200) }, null, 1));
  writeFileSync(SHOT_DIR + '/' + tag + '-choices.json', JSON.stringify(choices, null, 1));
  log('=== done ended=' + ended + ' steps=' + step + ' ===');
  proc.kill();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); log('ERR ' + e.message); proc.kill(); process.exit(1); });
