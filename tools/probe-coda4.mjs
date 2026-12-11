// 验证尾声全流程（intro → 史料 → choose → 重开）: node tools/probe-coda4.mjs <tag>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'CD5';
const P = 9930 + Math.floor(Math.random() * 40);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const LOG = `${ROOT}/_shots/${tag}-log.txt`;
writeFileSync(LOG, '');
const log = (s) => appendFileSync(LOG, s + '\n');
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
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${ROOT}/_shots/${name}.png`, Buffer.from(r.data, 'base64'));
};

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(3200);
await tap(800, 450);
await sleep(1700);
await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
await sleep(2500);

let introShot = false, chooseShot = false;
for (let i = 0; i < 26; i++) {
  const st = await ev(`(()=>{
    const ic=document.getElementById('introContainer');
    const on = ic && getComputedStyle(ic).display!=='none' && (ic.innerText||'').trim().length>0;
    const items=[...document.querySelectorAll('div[class*="_Choose_item_"]')].map(e=>(e.innerText||'').trim()).filter(Boolean);
    const uniq=[...new Set(items.flatMap(t=>t.split('\\n')))];
    return { intro:on, choose:uniq.slice(0,3) };
  })()`);
  log(`${i}  intro=${st.intro} choose=${JSON.stringify(st.choose)}`);
  if (st.intro && !introShot) { await sleep(3600); await shot(`${tag}-intro`); introShot = true; }
  if (st.choose.length) { await shot(`${tag}-choose`); chooseShot = true; log('CHOOSE ' + JSON.stringify(st.choose)); break; }
  await tap(800, 620);
  await sleep(950);
}
console.log(await (await import('node:fs')).readFileSync(LOG, 'utf8'));
console.log('introShot', introShot, 'chooseShot', chooseShot);
proc.kill();
process.exit(0);
