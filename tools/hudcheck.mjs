// 快速诊断：#day-hud 是否在运行中被移除；同时 dump body 直接子节点。
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9391);
const DIR = 'D:/金陵1937：最后八天/_shots';
mkdirSync(DIR + '/hudp' + PORT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];

const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + DIR + '/hudp' + PORT,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', URL_], { stdio: 'ignore' });

let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params }));
});
async function connect() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (e) => { const m = JSON.parse(e.data);
          if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
        return;
      }
    } catch {} await sleep(300);
  }
  throw new Error('CDP fail');
}
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.text };
  return r.result?.value;
};
async function tap(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' }); await sleep(20);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(30);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
const clickText = (label) => ev("(() => { const w=" + JSON.stringify(label) + ";"
  + " const els=[...document.querySelectorAll('div,button,span,a,li')].filter(e=>e.offsetParent!==null"
  + " && (e.innerText||'').trim()===w); if(!els.length) return null;"
  + " els.sort((a,b)=>a.children.length-b.children.length); els[0].click(); return true; })()");

const CHK = `(() => {
  const h = document.getElementById('day-hud');
  return {
    has: !!h,
    txt: h ? h.textContent : '',
    cls: h ? h.className : '',
    kids: [...document.body.children].map(e => (e.id ? '#' + e.id : '') + (e.className ? '.' + String(e.className).split(' ')[0] : '') + '<' + e.tagName + '>').join(' '),
    rootKids: (() => { const r = document.getElementById('root'); return r ? r.children.length : -1; })(),
  };
})()`;

(async () => {
  await connect(); await send('Page.enable'); await send('Runtime.enable');
  await sleep(3200);
  for (let k = 0; k < 12; k++) {
    if (await ev("(() => /LANGUAGE SELECT/.test(document.body.innerText))()")) {
      out.push('lang ' + JSON.stringify(await clickText('简体中文'))); await sleep(1800); continue; }
    const t = await ev("(() => /开始游戏/.test(document.body.innerText) && /继续游戏/.test(document.body.innerText))()");
    if (t) { out.push('start ' + JSON.stringify(await clickText('开始游戏'))); await sleep(2000); break; }
    await sleep(700);
  }
  await sleep(2000);
  const t0 = Date.now();
  let n = 0;
  while ((Date.now() - t0) / 1000 < 150) {
    const s = await ev(CHK);
    out.push('[' + Math.round((Date.now() - t0) / 1000) + 's] has=' + s.has + ' txt=' + s.txt + ' cls=' + s.cls + ' rootKids=' + s.rootKids + ' bodyKids=' + s.kids);
    await tap(790, 400); n++;
    await sleep(900);
  }
  writeFileSync(DIR + '/hudcheck.txt', out.join('\n'));
  console.log(out.filter((l) => l.indexOf('bodyKids') > 0).length + ' probes');
  proc.kill(); process.exit(0);
})().catch((e) => { writeFileSync(DIR + '/hudcheck.txt', out.join('\n') + '\nERR ' + e.message); console.error(e.message); proc.kill(); process.exit(1); });
