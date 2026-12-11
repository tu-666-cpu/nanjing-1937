// 线上完整通关测试：点「快进」跳过八天，确认能走到结局并截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9661;
const DIR = '_shots/RUN';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/ep-run',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 100; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { try { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result?.value; } catch { return null; } };
  const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); } catch {} };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const clickText = async (txt) => ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()===${JSON.stringify(txt)});if(!a.length)return 'none';let n=a[0];for(let i=0;i<5&&n;i++){n.click&&n.click();n=n.parentElement;}return 'ok'})()`);

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(10000);
  await tap(800, 500); await sleep(6500);
  await clickText('开始游戏');
  await sleep(5000);

  // 开快进
  for (let k = 0; k < 3; k++) { await clickText('快进'); await sleep(800); }
  console.log('fast-forward on');

  let seen = new Set();
  for (let i = 0; i < 120; i++) {
    await sleep(900);
    const n = await ev(`document.querySelectorAll('[class*="_Choose_item_"]').length`);
    if (n > 0) {
      const first = await ev(`(()=>{const a=document.querySelectorAll('[class*="_Choose_item_"]')[0];return (a.innerText||'').replace(/\\s+/g,'').slice(0,14)})()`);
      if (!seen.has(first)) { seen.add(first); console.log('choice:', first); }
      const pos = await ev(`(()=>{const a=[...document.querySelectorAll('[class*="_Choose_item_"]')][0];const r=a.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
      if (pos) { const c = JSON.parse(pos); await tap(c[0], c[1]); }
      await sleep(700);
      continue;
    }
    const t2 = await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');return m?(m.innerText||'').replace(/\\s+/g,' '):''})()`);
    if (t2 && /评语|总评|结局|史料|本作|完/.test(t2) && t2.length > 10) {
      console.log('ENDING TEXT:', t2.slice(0, 80));
      await sleep(2500);
      await shot('ending-' + Date.now().toString().slice(-5));
      break;
    }
    if (i % 5 === 0) { await tap(800, 600); }
  }
  await sleep(1500);
  await shot('last');
  console.log('FINAL:', JSON.stringify((await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');return m?(m.innerText||'').replace(/\\s+/g,' ').slice(0,140):'NO'})()`))));
  console.log('CHOICE_SET:', [...seen].join(' / '));
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error('FATAL', e.message); try { proc.kill(); } catch {} process.exit(1); });
