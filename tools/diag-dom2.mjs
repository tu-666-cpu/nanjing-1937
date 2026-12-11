// 诊断文本框 DOM 三层结构与各层文本
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9431;
mkdirSync('_shots', { recursive: true });
const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1600,900',
  '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-DOM', '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = async () => { for (let i = 0; i < 60; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:5273/' }); await sleep(4000);
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
  const clickText = async (txt) => ev(`(()=>{const els=[...document.querySelectorAll('div,span,button')];const e=els.find(x=>x.children.length===0&&(x.textContent||'').trim()===${JSON.stringify(txt)});if(e){e.click();return true}return false})()`);
  await clickText('简体中文'); await sleep(900); await clickText('开始游戏'); await sleep(3000);
  const tap = async (x = 800, y = 600) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  for (let i = 0; i < 10; i++) { await tap(); await sleep(900); }

  const dump = await ev(`(()=>{
    const boxes=[...document.querySelectorAll('[class*="_TextBox_main_"]')];
    const b=boxes[boxes.length-1];
    if(!b) return 'no box';
    const walk=(el,d)=>{
      if(d>4) return null;
      return {cls:(el.className||'').toString().slice(0,80), tag:el.tagName,
        direct:[...el.children].length,
        txt:(el.textContent||'').slice(0,50),
        kids:[...el.children].slice(0,4).map(c=>walk(c,d+1))};
    };
    return JSON.stringify(walk(b,0),null,1);
  })()`);
  console.log(dump);
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
