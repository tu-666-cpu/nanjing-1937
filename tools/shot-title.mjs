// 截标题页：node tools/shot-title.mjs <tag> <点击后等待ms>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'TITLE';
const waitAfter = Number(process.argv[3] || 6000);
const P = 9472;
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

for (let i = 0; i < 80; i++) {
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

await send('Page.enable');
await send('Runtime.enable');
await sleep(3600);

const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(30);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

await tap(800, 450);
await sleep(waitAfter);

const probe = await send('Runtime.evaluate', {
  expression: `JSON.stringify({
    layers: [...document.querySelectorAll('[class*="Title"]')].map(e => [
      e.className.split(' ')[0], getComputedStyle(e).opacity, getComputedStyle(e).display
    ]),
    splash: (()=>{const e=document.querySelector('.html-body__title-enter');return e?[getComputedStyle(e).opacity,getComputedStyle(e).display]:null})(),
    bgimg: document.querySelector('[class*="Title_background"] img, [class*="Title_main"] img')?.src?.slice(-40) || null
  })`,
  returnByValue: true,
});
console.log(probe.result.value);

const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`${ROOT}/_shots/${tag}.png`, Buffer.from(r.data, 'base64'));

proc.kill();
process.exit(0);
