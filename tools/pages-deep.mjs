// 线上验证：走到第一张决策卡 + 态势面板，各截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9651;
const DIR = '_shots/DEEP';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-deep',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 100; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { try { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); if (r.exceptionDetails) return 'EXC'; return r.result?.value; } catch { return 'ERR'; } };
  const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); } catch (e) { console.log('shotfail', n); } };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const enter = async () => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  };
  const hasChoice = async () => ev(`document.querySelectorAll('[class*="_Choose_item_"]').length`);

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(9000);
  await tap(800, 500); await sleep(6000);
  await ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='开始游戏');if(a[0]){let n=a[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}}return 1})()`);

  let found = false;
  for (let i = 0; i < 40; i++) {
    await sleep(1600);
    const n = await hasChoice();
    if (n > 0) { console.log('CHOICE at step', i, 'items', n); found = true; break; }
    if (i % 2 === 0) await enter(); else await tap(800, 600);
  }
  await sleep(3500);
  await shot('choice');
  console.log('CHOICE_TEXT:', JSON.stringify(await ev(`(()=>{const a=[...document.querySelectorAll('[class*="_Choose_item_"]')];return a.map(e=>(e.innerText||'').replace(/\\s+/g,' ').trim()).join(' | ')})()`)));
  console.log('PANEL:', JSON.stringify(await ev(`(()=>{const p=document.getElementById('hud-panel')||document.querySelector('[class*="hud"]');return p?(p.innerText||'').replace(/\\s+/g,' ').slice(0,200):'NO_HUD'})()`)));

  if (found) {
    // 点第一个选项
    const pos = await ev(`(()=>{const a=[...document.querySelectorAll('[class*="_Choose_item_"]')][0];const r=a.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
    if (pos && pos !== 'ERR') { const c = JSON.parse(pos); console.log('click', c); await tap(c[0], c[1]); }
    await sleep(5000);
    await shot('after-choice');
    console.log('AFTER:', JSON.stringify(await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');return m?(m.innerText||'').replace(/\\s+/g,' ').slice(0,100):'NO'})()`)));
  }
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error('FATAL', e.message); try { proc.kill(); } catch {} process.exit(1); });
