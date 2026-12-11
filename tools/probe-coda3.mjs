// 真实推进：点开始后连点若干次，采样 intro：node tools/probe-coda3.mjs <tag> [点击数]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'CD3';
const clicks = Number(process.argv[3] || 6);
const P = 9890 + Math.floor(Math.random() * 40);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now(),
], { stdio: 'ignore' });

let ws, id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  return r.result ? r.result.value : undefined;
};

for (let i = 0; i < 100; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
    const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pg) {
      ws = new WebSocket(pg.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pend.has(m.id)) {
          const { res, rej } = pend.get(m.id); pend.delete(m.id);
          m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        }
      };
      break;
    }
  } catch {}
  await sleep(300);
}
if (!ws) { proc.kill(); process.exit(1); }

const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(3200);
await tap(800, 450);
await sleep(1700);
await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
await sleep(2600);

for (let c = 0; c < clicks; c++) {
  const ic = await ev(`(()=>{const e=document.getElementById('introContainer');return e?getComputedStyle(e).display:'NO';})()`);
  if (ic === 'block') break;
  await tap(800, 620);
  await sleep(1000);
}

await sleep(4200);
const info = await ev(`(()=>{
  const ic=document.getElementById('introContainer');
  const cs=getComputedStyle(ic);
  const inner=ic.firstElementChild;
  const body=[...document.querySelectorAll('[class*="_TextBox_textElement"]')].length;
  return { disp:cs.display, innerH: inner?Math.round(inner.getBoundingClientRect().height):null,
    innerBottom: inner?Math.round(inner.getBoundingClientRect().bottom):null,
    lines: inner&&inner.firstElementChild?inner.firstElementChild.children.length:0,
    txt:(ic.innerText||'').replace(/\\s+/g,' ').slice(0,90), dots: body };
})()`);
const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`${ROOT}/_shots/${tag}-full.png`, Buffer.from(r.data, 'base64'));
console.log(JSON.stringify(info, null, 1));
proc.kill();
process.exit(0);
