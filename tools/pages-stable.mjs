// 极简：跑到稳定对话帧 → 截图 + 读可见文字样式
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const TAG = process.argv[3] || 'V1';
const P = 9650;
const DIR = '_shots/STABLE';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-st-' + TAG,
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 100; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { try { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); if (r.exceptionDetails) return 'EXC:' + r.exceptionDetails.text; return r.result?.value; } catch (e) { return 'ERR:' + e.message; } };
  const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); } catch (e) { console.log('shotfail', e.message); } };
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
  await tap(800, 500); await sleep(6000);
  await ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='开始游戏');if(a[0]){let n=a[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}}return 1})()`);
  for (let i = 0; i < 13; i++) { await sleep(2000); if (i % 2 === 0) await enter(); else await tap(800, 600); }
  await sleep(9000);
  await shot('a-' + TAG);

  console.log('VISIBLE:', JSON.stringify(await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');return m?(m.innerText||'').replace(/\\s+/g,' ').slice(0,120):'NO_MAIN'})()`)));
  console.log('COLOR:', JSON.stringify(await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');if(!m)return 'NO';const c=getComputedStyle(m);const r=m.getBoundingClientRect();return JSON.stringify({color:c.color,bg:c.backgroundColor,op:c.opacity,fs:c.fontSize,rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})})()`)));
  console.log('BOX:', JSON.stringify(await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_"]');if(!m)return 'NO';const c=getComputedStyle(m);const r=m.getBoundingClientRect();return JSON.stringify({cls:String(m.className),bg:c.backgroundColor,bgImg:(c.backgroundImage||'').slice(0,90),rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})})()`)));
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error('FATAL', e.message); try { proc.kill(); } catch {} process.exit(1); });
