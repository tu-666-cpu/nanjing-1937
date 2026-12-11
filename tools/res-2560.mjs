// 单独复测 2560x1440
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const OUT = 'D:/金陵1937：最后八天/_shots/res2';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const PORT = 9641;
const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=D:/金陵1937：最后八天/_shots/profr2',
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

await send('Emulation.setDeviceMetricsOverride', { width: 2560, height: 1440, deviceScaleFactor: 1, mobile: false });
await send('Page.enable');
const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const shot = async (n) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64'));
};
const tap = async (x, y) => {
  for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: t === 'mousePressed' ? 1 : 0 });
    await sleep(80);
  }
};

await sleep(3000);
await shot('a-splash');
console.log('splash state:', await evalJs(`JSON.stringify({
  splash: document.querySelector('.html-body__title-enter')?.style.display,
  bg: document.querySelector('.html-body__title-enter')?.style.background?.slice(0,60),
  title: !!document.querySelector('div[class*="_Title_main_"]'),
})`));

await tap(1280, 720);
await sleep(1500);
await shot('b-after-tap');
console.log('after tap:', await evalJs(`JSON.stringify({
  splash: document.querySelector('.html-body__title-enter')?.style.display,
  op: document.querySelector('.html-body__title-enter')?.style.opacity,
  bg: document.querySelector('.html-body__title-enter')?.style.background?.slice(0,60),
})`));

await sleep(2500);
await shot('c-title');
const r = await evalJs(`(() => {
  const btns = [...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e => !e.className.includes('text'));
  const b = btns[0]; if (!b) return 'NO';
  const rr = b.getBoundingClientRect();
  b.click();
  return JSON.stringify({ n: btns.length, rect: [rr.x, rr.y, rr.width, rr.height] });
})()`);
console.log('click start:', r);

await sleep(3200);
await shot('d-intro');
console.log('scene:', await evalJs(`JSON.stringify({
  hasBox: !!document.querySelector('div[class*="_TextBox_main_"]'),
  body: document.body.innerText.slice(0,120),
})`));

ws.close(); proc.kill();
console.log('done');
