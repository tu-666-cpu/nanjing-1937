// 进入游戏后立即采样 audio 元素，确认 playEffect 出声
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9940 + Math.floor(Math.random() * 9);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now()], { stdio: 'ignore' });

let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true }); return r.result ? r.result.value : undefined; };
for (let i = 0; i < 100; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
    const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pg) {
      ws = new WebSocket(pg.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
      break;
    }
  } catch {}
  await sleep(300);
}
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
await tap(800, 450); await sleep(1700);
await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
// 立刻密集采样
const samples = [];
for (let i = 0; i < 40; i++) {
  const s = await ev(`[...document.querySelectorAll('audio')].map(a=>({u:(a.currentSrc||a.src||'').split('/').pop(), t:+a.currentTime.toFixed(2), p:!a.paused, v:a.volume}))`);
  samples.push(s);
  await sleep(250);
}
const agg = {};
for (const row of samples) for (const a of row) {
  if (!a.u) continue;
  if (!agg[a.u]) agg[a.u] = { maxT: 0, played: false, vol: a.v };
  agg[a.u].maxT = Math.max(agg[a.u].maxT, a.t);
  if (a.p && a.t > 0) agg[a.u].played = true;
}
console.log('采样 40 帧，音频聚合：');
for (const [k, v] of Object.entries(agg)) console.log(`  ${k.padEnd(20)} maxT=${v.maxT}s  播放中=${v.played}  vol=${v.vol}`);
proc.kill();
process.exit(0);
