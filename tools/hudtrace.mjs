// 时间线记录：页面内每 180ms 采样 [hud 文本, 当前可见正文]，去重后 dump。
// 用法: node tools/hudtrace.mjs <最大秒数> [间隔ms]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9401);
const DIR = 'D:/金陵1937：最后八天/_shots';
mkdirSync(DIR + '/ht' + PORT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];

const maxSec = Number(process.argv[2] || 300);
const GAP = Number(process.argv[3] || 700);

const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + DIR + '/ht' + PORT,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', URL_], { stdio: 'ignore' });

let ws, id = 0; const pending = new Map();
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
        ws.onmessage = (e) => { const m = JSON.parse(e.data);
          if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
        return;
      }
    } catch {} await sleep(300);
  }
  throw new Error('CDP fail');
}
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.text };
  return r.result?.value;
};
async function tap(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' }); await sleep(20);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(30);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
const clickText = (label) => ev("(() => { const w=" + JSON.stringify(label) + ";"
  + " const els=[...document.querySelectorAll('div,button,span,a,li')].filter(e=>e.offsetParent!==null"
  + " && (e.innerText||'').trim()===w); if(!els.length) return null;"
  + " els.sort((a,b)=>a.children.length-b.children.length); els[0].click(); return true; })()");

const INSTALL = `(() => {
  window.__T = [];
  const grab = () => {
    const hud = document.getElementById('day-hud');
    let box = '';
    const all = document.querySelectorAll('[class*="_TextBox_main_"]');
    for (const b of all) {
      const st = getComputedStyle(b); const r = b.getBoundingClientRect();
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity||'1') < 0.05) continue;
      if (r.width < 4 || r.height < 4) continue;
      if (!b.querySelector('[class*="_TextBox_textElement"]')) continue;
      let t = '';
      const outer = b.querySelectorAll('[class*="_outer_"]');
      if (outer.length) { for (const o of outer) t += o.textContent || ''; }
      if (!t) t = b.textContent || '';
      box = t;
    }
    return { h: hud ? (hud.textContent||'') : 'NOHUD', c: hud ? hud.className : '', b: box.slice(0, 70) };
  };
  window.__tick = () => {
    const s = grab();
    const last = window.__T[window.__T.length - 1];
    if (!last || last.h !== s.h || last.b !== s.b) window.__T.push(s);
  };
  window.__iv = setInterval(window.__tick, 150);
  return 'ok';
})()`;

(async () => {
  await connect(); await send('Page.enable'); await send('Runtime.enable');
  await sleep(3200);
  for (let k = 0; k < 12; k++) {
    if (await ev("(() => /LANGUAGE SELECT/.test(document.body.innerText))()")) {
      out.push('lang ' + JSON.stringify(await clickText('简体中文'))); await sleep(1800); continue; }
    if (await ev("(() => /开始游戏/.test(document.body.innerText) && /继续游戏/.test(document.body.innerText))()")) {
      out.push('start ' + JSON.stringify(await clickText('开始游戏'))); await sleep(2200); break; }
    await sleep(700);
  }
  out.push('install ' + JSON.stringify(await ev(INSTALL)));
  await sleep(1500);

  const t0 = Date.now();
  let step = 0;
  while ((Date.now() - t0) / 1000 < maxSec) {
    const opts = await ev("(() => [...document.querySelectorAll('div[class*=\"_Choose_item_\"]')].filter(e=>e.offsetParent!==null&&e.innerText.trim()).map(e=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),t:e.innerText.trim().slice(0,30)};}))()");
    if (Array.isArray(opts) && opts.length) {
      out.push('CHOICE ' + opts.map(o => o.t).join(' | '));
      await sleep(300); await tap(opts[0].x, opts[0].y); await sleep(1400); continue;
    }
    await tap(790, 400); step++; await sleep(GAP);
  }
  const trace = await ev("(() => { clearInterval(window.__iv); return window.__T; })()");
  writeFileSync(DIR + '/hudtrace.json', JSON.stringify(trace, null, 0));
  const lines = trace.map((r) => '[' + r.h + '|' + r.c + '] ' + r.b);
  writeFileSync(DIR + '/hudtrace.txt', out.join('\n') + '\n----\n' + lines.join('\n'));
  console.log('trace rows=' + trace.length + ' steps=' + step);
  proc.kill(); process.exit(0);
})().catch((e) => { console.error('ERR ' + e.message); writeFileSync(DIR + '/hudtrace.txt', out.join('\n') + '\nERR ' + e.message); proc.kill(); process.exit(1); });
