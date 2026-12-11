// 开篇规则面板验证：用 probe-panel 同款可靠循环，抓 "推演规则" intro
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9820 + Math.floor(Math.random() * 40);
const DIR = `${ROOT}/_shots/tpr${P}`;
mkdirSync(DIR, { recursive: true });
const LOG = `${ROOT}/_shots/rules-log.txt`;
writeFileSync(LOG, '');
const log = (s) => appendFileSync(LOG, s + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now(),
], { stdio: 'ignore' });

let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true }); return r.result ? r.result.value : undefined; };
for (let i = 0; i < 100; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
    const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
      break; }
  } catch {}
  await sleep(300);
}
if (!ws) { proc.kill(); process.exit(1); }
const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 }); await sleep(50);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(70);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

await send('Page.enable');
await sleep(3000);
await tap(800, 450); await sleep(1600);           // splash
await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
await sleep(2200);

const t0 = Date.now();
let seen = 0;
while ((Date.now() - t0) / 1000 < 60 && seen < 1) {
  const st = await ev(`(()=>{
    const ic=document.getElementById('introContainer');
    const txt = ic ? (ic.innerText||'').replace(/\\s+/g,' ') : '';
    const on = !!ic && getComputedStyle(ic).display!=='none' && txt.trim().length>0;
    const isRules = on && txt.indexOf('推演规则')>=0;
    const isDecl = on && txt.indexOf('历史推演')>=0;
    return JSON.stringify({on, isRules, isDecl, txt: txt.slice(0,120)});
  })()`);
  const o = JSON.parse(st || '{}');
  if (o.isRules) {
    await sleep(2000);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${ROOT}/_shots/rules.png`, Buffer.from(s.data, 'base64'));
    log('RULES#1 ' + o.txt);
    seen = 1; break;
  }
  log((o.on ? (o.isRules ? 'RULES' : o.isDecl ? 'DECL' : 'INTRO') : '-') + ' ' + o.txt);
  await tap(800, 420);
  await sleep(560);
}
log(`=== done seen=${seen} ===`);
ws.close(); proc.kill(); await sleep(400); process.exit(0);
