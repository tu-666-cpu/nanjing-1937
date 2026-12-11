// HUD 诊断：逐步记录 #hud 文本、当前正文、以及正文里出现的日期章节头。
// 用法: node tools/hudprobe.mjs <最大秒数> [间隔ms]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9381);
const SHOT_DIR = process.cwd() + '/_shots';
const PROFILE = SHOT_DIR + '/hudprof' + PORT;
mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const maxSec = Number(process.argv[2] || 200);
const GAP = Number(process.argv[3] || 700);
const LOGF = SHOT_DIR + '/hudprobe-log.txt';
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

// 复刻 index.html 里的 visibleBox / plainText，并把 #hud 一起读出来
const PROBE = `(() => {
  const vis = (e) => e && e.offsetParent !== null;
  const opts = [...document.querySelectorAll('div[class*="_Choose_item_"]')]
    .filter(e => vis(e) && e.innerText && e.innerText.trim());
  const boxes = [...document.querySelectorAll('[class*="_TextBox_main_"]')];
  const info = [];
  let last = null, lastText = '';
  for (const b of boxes) {
    const st = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    const hasEl = !!b.querySelector('[class*="_TextBox_textElement"]');
    const ok = !(st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity||'1') < 0.05)
      && r.width >= 4 && r.height >= 4 && hasEl;
    let txt = '';
    if (hasEl) {
      const outer = b.querySelectorAll('[class*="_outer_"]');
      if (outer.length) { for (const o of outer) txt += o.textContent || ''; }
      if (!txt) {
        const t = b.textContent || '';
        let tri = t.length >= 3;
        for (let i = 0; tri && i + 2 < t.length; i += 3) { if (!(t[i]===t[i+1] && t[i+1]===t[i+2])) tri = false; }
        if (tri) { for (let i = 0; i < t.length; i += 3) txt += t[i]; } else txt = t;
      }
    }
    info.push({ ok, w: Math.round(r.width), h: Math.round(r.height), op: st.opacity, disp: st.display, vis: st.visibility, outerN: b.querySelectorAll('[class*="_outer_"]').length, elN: b.querySelectorAll('[class*="_TextBox_textElement"]').length, txt: txt.slice(0, 30) });
    if (ok) { last = b; lastText = txt; }
  }
  const hud = document.getElementById('day-hud');
  const bt = document.body.innerText;
  return {
    opts: opts.map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim().slice(0, 50), x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; }),
    hud: hud ? (hud.textContent || '') : '(no #hud)',
    hudCls: hud ? hud.className : '',
    boxTxt: lastText.slice(0, 60),
    boxes: info,
    hasTitle: /开始游戏/.test(bt) && /继续游戏/.test(bt),
    endFlag: /重新走一遍这八天/.test(bt),
    header: (bt.match(/【十二月[一二三四五六七八九十]+日/g) || []).slice(-1)[0] || '',
  };
})()`;

(async () => {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(3200);
  log('=== hudprobe ' + new Date().toISOString() + ' ===');

  for (let k = 0; k < 12; k++) {
    const langOpen = await evaluate("(() => /LANGUAGE SELECT/.test(document.body.innerText))()");
    if (langOpen) { log('lang ' + JSON.stringify(await pressText('简体中文', true))); await sleep(1800); continue; }
    const st = await evaluate(PROBE);
    if (!st || st.hasTitle === false) { await sleep(700); continue; }
    log('start ' + JSON.stringify(await pressText('开始游戏', true)));
    await sleep(2000);
    break;
  }
  await sleep(2500);

  const t0 = Date.now();
  let step = 0, lastSig = '';
  while ((Date.now() - t0) / 1000 < maxSec) {
    const st = await evaluate(PROBE);
    if (!st || st.__err) { await sleep(400); continue; }
    if (st.opts.length) {
      log('CHOICE ' + st.opts.map(o => o.t).join(' / ') + ' => ' + st.opts[0].t + ' | hud=' + st.hud);
      await sleep(300);
      await tap(st.opts[0].x, st.opts[0].y);
      await sleep(1300);
      step++;
      continue;
    }
    if (st.hasTitle) { await sleep(600); continue; }
    const sig = st.hud + '|' + st.header + '|' + st.boxTxt.slice(0, 12);
    if (sig !== lastSig) {
      lastSig = sig;
      log('S' + step + ' hud=' + st.hud + ' cls=' + st.hudCls + ' header=' + (st.header || '-') + ' box="' + st.boxTxt.replace(/\s+/g, ' ') + '" nBox=' + st.boxes.length + ' ok=' + st.boxes.filter(b => b.ok).length);
      if (st.header && st.hud.indexOf(st.header.replace('【', '').replace('日', '')) < 0) {
        log('MISMATCH ' + JSON.stringify(st.boxes));
      }
    }
    await tap(790, 400);
    step++;
    await sleep(GAP);
  }
  log('=== done steps=' + step + ' ===');
  proc.kill();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); log('ERR ' + e.message); proc.kill(); process.exit(1); });
