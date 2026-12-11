// 抓取 404 的具体 URL
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const W = Number(process.argv[2] || 2560), H = Number(process.argv[3] || 1440);
const PORT = Number(process.argv[4] || 9661);

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=D:/金陵1937：最后八天/_shots/profr4',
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
const bad = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); return; }
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
    bad.push(m.params.response.status + ' ' + m.params.response.url);
  }
  if (m.method === 'Network.loadingFailed') {
    bad.push('FAIL ' + (m.params.errorText || '') + ' ' + (m.params.requestId || ''));
  }
};
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(res => {
  const mid = ++id; pending.set(mid, res);
  ws.send(JSON.stringify({ id: mid, method, params }));
});

await send('Network.enable');
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
const tap = async (x, y) => {
  for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: t === 'mousePressed' ? 1 : 0 });
    await sleep(80);
  }
};

await sleep(2600);
await tap(Math.floor(W / 2), Math.floor(H / 2));
await sleep(2200);
await evalJs(`[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0].click()`);
await sleep(2200);
await tap(Math.floor(W / 2), Math.floor(H * 0.85));
await sleep(2200);

console.log('--- BAD REQUESTS ---');
console.log([...new Set(bad)].join('\n'));
console.log('--- SETVARS ---');
console.log(await evalJs(`JSON.stringify({
  stage: !!document.documentElement,
  bodyCls: document.body.className,
  rootChildren: [...document.getElementById('root').children].map(e => e.className).slice(0,8),
})`));

ws.close(); proc.kill();
