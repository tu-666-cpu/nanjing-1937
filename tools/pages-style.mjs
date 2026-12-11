// 检查线上文本框计算样式与文字可见性 + 稳定帧截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9647;
const DIR = '_shots/STYLE';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-style',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 80; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'EXC:' + r.exceptionDetails.text; return r.result?.value; };
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const enter = async () => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  };

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(9000);
  await tap(800, 500);
  await sleep(6000);
  await ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='开始游戏');if(a[0]){let n=a[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}}return 1})()`);
  for (let i = 0; i < 12; i++) { await sleep(2200); if (i % 2 === 0) await enter(); else await tap(800, 600); }

  // 等文字完全打完
  await sleep(6000);
  await shot('stable');

  console.log('STYLE:', await ev(`(()=>{
    const main=document.querySelector('[class*="_TextBox_main_"]');
    const txt=document.querySelector('[class*="_text_"]');
    const box=document.querySelector('[class*="_TextBox_"]');
    const g=e=>{if(!e)return null;const c=getComputedStyle(e);const r=e.getBoundingClientRect();return {cls:String(e.className),color:c.color,bg:c.backgroundColor,bgImg:(c.backgroundImage||'').slice(0,80),fs:c.fontSize,op:c.opacity,rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],txt:(e.textContent||'').trim().slice(0,40)}};
    return JSON.stringify({main:g(main),txt:g(txt),box:g(box)},null,1)})()`));

  console.log('FIG:', await ev(`(()=>{const f=document.querySelector('[class*="_fig_"]');const c=getComputedStyle(f);const r=f.getBoundingClientRect();return JSON.stringify({cls:String(f.className),op:c.opacity,rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})})()`));

  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
