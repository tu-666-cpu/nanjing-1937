// 直接以真实窗口尺寸启动，不用 deviceMetricsOverride
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const OUT = 'D:/金陵1937：最后八天/_shots/res4';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const W = Number(process.argv[2] || 2560), H = Number(process.argv[3] || 1440);
const PORT = Number(process.argv[4] || 9681);

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=D:/金陵1937：最后八天/_shots/profr5${PORT}`,
  `--window-size=${W},${H}`, '--force-device-scale-factor=1',
  '--no-first-run', '--no-default-browser-check', URL_,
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
const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const shot = async (n) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${OUT}/${W}x${H}-${n}.png`, Buffer.from(r.data, 'base64'));
};
const tap = async (x, y) => {
  for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: t === 'mousePressed' ? 1 : 0 });
    await sleep(80);
  }
};

await sleep(3000);
console.log('viewport:', await evalJs(`innerWidth + 'x' + innerHeight`));
await shot('splash');
await tap(Math.floor(W / 2), Math.floor(H / 2));
await sleep(2400);
await shot('title');
await evalJs(`[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0].click()`);
await sleep(3400);
await shot('intro');
console.log('state:', await evalJs(`JSON.stringify({
  vw: innerWidth, vh: innerHeight,
  bg: [...document.querySelectorAll('div[class*="Background"]')].map(e => e.className + '|' + (e.style.backgroundImage||'').slice(0,60)),
  img: [...document.querySelectorAll('img')].map(i => i.getAttribute('src')),
  box: !!document.querySelector('div[class*="_TextBox_main_"]'),
  intro: (document.querySelector('#introContainer')||{}).innerText?.slice(0,40),
})`));

ws.close(); proc.kill();
