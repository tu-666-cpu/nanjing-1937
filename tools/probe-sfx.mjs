// 实机验证：进入 day11，确认 sfx-telegraph 被加载并播放
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9970 + Math.floor(Math.random() * 20);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now()], { stdio: 'ignore' });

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
await sleep(2500);

// 页面内常驻采样：记录所有出现过的 audio src 与 currentTime
await ev(`(()=>{
  window.__seen = [];
  setInterval(()=>{
    for (const a of document.querySelectorAll('audio')) {
      const u = (a.currentSrc||a.src||'').split('/').pop();
      if (u && a.currentTime > 0.02) {
        const k = u;
        if (!window.__seen.find(s=>s.u===k)) window.__seen.push({u:k, t:a.currentTime, d:a.duration, v:a.volume});
      }
    }
  }, 120);
  return 1;
})()`);

// 快速推进：连续点击，直到页面上出现 day11 的章节，或超出预算
let hit = false;
for (let i = 0; i < 700; i++) {
  await tap(800, 620);
  await sleep(110);
  if (i % 12 === 0) {
    const txt = await ev(`(document.querySelector('[class*="_TextBox_main_"]')||{}).innerText||''`);
    if (txt.includes('三封电报')) { hit = true; break; }
  }
}
await sleep(2500);
const seen = await ev(`window.__seen`);
console.log('到达 day11:', hit);
console.log('捕获到的音频（前 14 条）：');
for (const s of (seen || []).slice(0, 14)) {
  console.log(`  ${s.u.padEnd(22)} t=${(+s.t).toFixed(2)}s  dur=${(+s.d).toFixed(2)}s  vol=${s.v}`);
}
proc.kill();
process.exit(0);
