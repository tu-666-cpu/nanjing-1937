// 自动玩家 v5：状态感知。标题页 -> 语言选择(若出现) -> 开始游戏 -> 快进跑对白 -> 遇选项选择。
// 用法: node tools/autoplay.mjs <tag> <最大秒数> [策略0=总选第一 1=轮换 2=随机]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
const LOGF = 'D:/金陵1937：最后八天/_shots/' + (process.argv[2]||'auto') + '-log.txt';
const fsLog = (l) => appendFileSync(LOGF, l + '\n');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9343);
const SHOT_DIR = 'D:/金陵1937：最后八天/_shots';
const PROFILE = SHOT_DIR + '/prof' + PORT;
mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tag = process.argv[2] || 'auto';
const maxSec = Number(process.argv[3] || 600);
const policy = Number(process.argv[4] || 0);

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

// 真实鼠标事件（推进对白、点击选项）
async function tap(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(25);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(35);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

// 按文字直接派发元素 click（标题、语言、底部按钮）
async function pressText(label, exact = true) {
  const expr = "(() => { const want = " + JSON.stringify(label) + ";"
    + " const els = [...document.querySelectorAll('div,button,span,a,li')].filter(e => e.offsetParent !== null"
    + " && (e.innerText||'').trim() && (e.innerText||'').trim().length < 40"
    + " && (" + (exact ? "(e.innerText||'').trim() === want" : "(e.innerText||'').trim().includes(want)") + "));"
    + " if (!els.length) return null;"
    + " els.sort((a,b) => a.children.length - b.children.length);"
    + " const r = els[0].getBoundingClientRect();"
    + " els[0].click(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()";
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
  const box = document.querySelector('div[class*="_TextBox_textElement_"]');
  const bt = document.body.innerText;
  return {
    opts: opts.map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim().slice(0,60), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; }),
    text: box ? box.innerText.trim().slice(0, 220) : '',
    hasTitle: /开始游戏/.test(bt) && /继续游戏/.test(bt),
    endFlag: /重新走一遍这八天/.test(bt),
    date: (bt.match(/1937\\.12\\.\\d\\d/) || [''])[0],
    fastForwarding: /取消快进/.test(bt),
  };
})()`;

(async () => {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(3200);

  // ---- 开场 ----
  for (let k = 0; k < 10; k++) {
    const langOpen = await evaluate("(() => /LANGUAGE SELECT/.test(document.body.innerText))()");
    if (langOpen) {
      const p = await pressText('简体中文', true);
      if (p) { await sleep(1800); continue; }
      await sleep(600); continue;
    }
    const st = await evaluate(PROBE);
    if (!st || st.hasTitle === false) { await sleep(700); continue; }
    const p = await pressText('开始游戏', true);
    if (p) { await sleep(2000); break; }
    await sleep(700);
  }
  await sleep(3500);

  const t0 = Date.now();
  let pickIdx = 0, step = 0, ended = false, stuckRounds = 0;
  const choices = [], dates = new Map();
  let lastFastAt = 0, lastText = '';

  while ((Date.now() - t0) / 1000 < maxSec) {
    const st = await evaluate(PROBE);
    if (!st || st.__err) { await sleep(400); continue; }
    if (st.date) dates.set(st.date, (dates.get(st.date) || 0) + 1);

    if (st.opts.length) {
      let i = 0;
      if (policy === 1) i = pickIdx % st.opts.length;
      else if (policy === 2) i = Math.floor(Math.random() * st.opts.length);
      pickIdx++;
      choices.push({ date: st.date, opts: st.opts.map(o => o.t), pick: st.opts[i].t });
      await sleep(400);
      await tap(st.opts[i].x, st.opts[i].y);
      await sleep(1500);
      continue;
    }

    if (st.endFlag && step > 20) { ended = true; break; }
    if (st.hasTitle) { await sleep(800); continue; }

    if (st.text && st.text === lastText) stuckRounds++; else stuckRounds = 0;
    if (st.text !== lastText) fsLog('T ' + step + ' | ' + st.text.replace(/\s+/g,' ').slice(0,80));
    lastText = st.text;
    if (stuckRounds === 8) await shot(tag + '-stuck-' + step);

    if (!st.fastForwarding && Date.now() - lastFastAt > 1500) {
      const p = await pressText('快进', true);
      if (p) lastFastAt = Date.now();
    }
    if (step % 3 === 0) await tap(790, 400);
    step++;
    await sleep(240);
    if (step % 150 === 0) await shot(tag + '-' + String(step).padStart(4, '0'));
  }

  await shot(tag + '-END');
  const fin = await evaluate("(() => document.body.innerText.replace(/\\s+/g,' ').slice(0,320))()");
  const report = { tag, ended, steps: step, choiceCount: choices.length, dates: [...dates.keys()].sort(), final: fin };
  console.log(JSON.stringify(report, null, 1));
  writeFileSync(SHOT_DIR + '/' + tag + '-choices.json', JSON.stringify(choices, null, 1));
  proc.kill();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message, e.stack); proc.kill(); process.exit(1); });
