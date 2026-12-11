// 定位 splash 淡出期间的白色/浅灰帧来源
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 9561);
const URL = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROF = path.join(process.cwd(), '_shots', 'pwprof' + PORT);
fs.rmSync(PROF, { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jget = (p) => new Promise((res, rej) => {
  http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => {
    let d = ''; r.on('data', (c) => (d += c));
    r.on('end', () => { try { res(JSON.parse(d)); } catch { rej(new Error('bad')); } });
  }).on('error', rej);
});

const child = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROF}`, '--window-size=1600,900', '--no-first-run',
  '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: 'ignore' });

let ws, id = 0; const pend = new Map();
await (async () => {
  let ts = null;
  for (let i = 0; i < 60; i++) { try { ts = await jget('/json/list'); if (ts?.length) break; } catch {} await sleep(250); }
  const page = ts.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
})();
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  return r.result?.result?.value ?? r.result?.exceptionDetails?.text;
};
const shot = async (tag) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join('_shots', tag + '.png'), Buffer.from(r.result.data, 'base64'));
};

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(4500);

console.log('CSS 载入:', await ev(`[...document.styleSheets].map(s=>s.href||'inline').join(' | ')`));
console.log('backup 元素:', await ev(`(()=>{const el=document.querySelector('[class*="_Title_backup_background_"]');
  if(!el) return 'NOT FOUND';
  const cs=getComputedStyle(el);
  return JSON.stringify({tag:el.tagName, cls:el.className, bg:cs.backgroundImage.slice(0,120), bgc:cs.backgroundColor, z:cs.zIndex, disp:cs.display});})()`));

await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800, y: 450 });
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 800, y: 450, button: 'left', clickCount: 1 });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 800, y: 450, button: 'left', clickCount: 1 });

for (const t of [250, 700, 1200, 2200]) {
  await sleep(t === 250 ? 250 : 500);
  const info = await ev(`(()=>{const out=[];for(const el of document.elementsFromPoint(800,450).slice(0,7)){
    const cs=getComputedStyle(el);
    out.push({t:el.tagName,c:(el.className||'').toString().slice(0,60),bg:cs.backgroundColor,bgi:cs.backgroundImage.slice(0,70),z:cs.zIndex,op:cs.opacity,d:cs.display});}
    return JSON.stringify({t:${t},stack:out},null,0);})()`);
  console.log('--- t≈' + t + ' ---');
  console.log(info);
  await shot('PW-' + t);
}
ws.close(); child.kill();
