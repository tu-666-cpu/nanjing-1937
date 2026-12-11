// 1920 下的 DOM 结构 dump，找出背景层为何为空
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const OUT = 'D:/金陵1937：最后八天/_shots/res5';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const W = Number(process.argv[2] || 1920), H = Number(process.argv[3] || 1080);
const PORT = Number(process.argv[4] || 9691);

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=D:/金陵1937：最后八天/_shots/profr6${PORT}`,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', URL_,
], { stdio: 'ignore' });

let page = null;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) break;
  } catch {}
  await sleep(300);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0; const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
};
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(res => {
  const mid = ++id; pending.set(mid, res);
  ws.send(JSON.stringify({ id: mid, method, params }));
});

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const tap = async (x, y) => {
  for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: t === 'mousePressed' ? 1 : 0 });
    await sleep(80);
  }
};

await sleep(2800);
await tap(Math.floor(W / 2), Math.floor(H / 2));
await sleep(2200);
await evalJs(`[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0].click()`);
await sleep(3600);
await tap(Math.floor(W / 2), Math.floor(H * 0.85));
await sleep(2600);

const dump = await evalJs(`(() => {
  const walk = (el, d) => {
    if (d > 4) return '';
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    let s = '  '.repeat(d) + el.tagName.toLowerCase() + '.' + (el.className || '').toString().slice(0,46)
      + ' [' + Math.round(r.width) + 'x' + Math.round(r.height) + ' @' + Math.round(r.x) + ',' + Math.round(r.y) + ']'
      + ' disp=' + cs.display + ' op=' + cs.opacity
      + (cs.backgroundImage && cs.backgroundImage !== 'none' ? ' BG=' + cs.backgroundImage.slice(0,50) : '')
      + '\\n';
    for (const c of el.children) s += walk(c, d + 1);
    return s;
  };
  return walk(document.getElementById('root'), 0).slice(0, 5000);
})()`);
console.log(dump);
console.log('--- body class:', await evalJs(`document.body.className`));
console.log('--- root size:', await evalJs(`(()=>{const r=document.getElementById('root').getBoundingClientRect();return JSON.stringify([r.width,r.height])})()`));

console.log('--- STAGE VARS:', await evalJs(`(() => {
  const s = document.querySelector('[class*="_Stage_"]') || document.querySelector('[class*="stage"]');
  if (!s) return 'none';
  const cs = getComputedStyle(s);
  return JSON.stringify({ cls: s.className, transform: cs.transform, w: cs.width, h: cs.height, zoom: cs.zoom });
})()`));

ws.close(); proc.kill();
