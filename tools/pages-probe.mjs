// 探测线上标题页按钮 DOM 结构（宽口径）
import { spawn } from 'node:child_process';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const P = 9643;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-probe2',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const list = async () => { for (let i = 0; i < 80; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }
const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'EXC:' + JSON.stringify(r.exceptionDetails.text); return r.result?.value; };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  await send('Page.navigate', { url: 'https://tu-666-cpu.github.io/nanjing-1937/?v=' + Date.now() });
  await sleep(9000);
  await tap(800, 500);
  await sleep(6000);
  console.log('URL:', await ev('location.href'));
  console.log('TITLE_EL_COUNT:', await ev(`document.querySelectorAll('*').length`));
  console.log('HAS_TEXT:', await ev(`document.body.innerText.slice(0,300)`));
  console.log('MATCH:', await ev(`(()=>{const all=[...document.querySelectorAll('*')].filter(e=>/^开始游戏$/.test((e.textContent||'').trim()));return JSON.stringify(all.map(e=>{const r=e.getBoundingClientRect();return{tag:e.tagName,cls:String(e.className),rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]}}),null,1)})()`));
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
