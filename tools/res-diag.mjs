// 2560x1440 诊断：检查背景 img 是否加载、intro 容器状态、控制台错误
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const OUT = 'D:/金陵1937：最后八天/_shots/res3';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const W = Number(process.argv[2] || 2560), H = Number(process.argv[3] || 1440);
const PORT = Number(process.argv[4] || 9651);

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, '--user-data-dir=D:/金陵1937：最后八天/_shots/profr3',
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
const logs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
    logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    logs.push('EXC: ' + (m.params.exceptionDetails?.exception?.description || '').slice(0, 300));
  }
  if (m.method === 'Log.entryAdded') {
    logs.push('LOG[' + m.params.entry.level + ']: ' + m.params.entry.text.slice(0, 200));
  }
};
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(res => {
  const mid = ++id; pending.set(mid, res);
  ws.send(JSON.stringify({ id: mid, method, params }));
});

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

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

await sleep(2600);
await tap(Math.floor(W / 2), Math.floor(H / 2));
await sleep(2200);
await evalJs(`[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0].click()`);
await sleep(3000);

const state = await evalJs(`(() => {
  const imgs = [...document.querySelectorAll('img')].map(i => ({
    src: (i.getAttribute('src')||'').split('/').pop(),
    complete: i.complete, nw: i.naturalWidth, nh: i.naturalHeight,
    w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height),
    op: getComputedStyle(i).opacity, disp: getComputedStyle(i).display,
  }));
  const intro = document.querySelector('#introContainer');
  const cs = intro ? getComputedStyle(intro) : null;
  return JSON.stringify({
    vw: innerWidth, vh: innerHeight,
    imgs,
    intro: intro ? { text: intro.innerText.slice(0,60), disp: cs.display, op: cs.opacity,
      fs: cs.fontSize, color: cs.color, rect: (r => [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)])(intro.getBoundingClientRect()) } : null,
  });
})()`);
console.log('STATE', state);
await shot('after-start');

await sleep(2500);
await shot('after-wait');
console.log('LOGS', logs.slice(0, 12).join(' || ') || '(none)');

ws.close(); proc.kill();
