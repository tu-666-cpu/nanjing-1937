// 线上完整通关：鼠标连点 + 选项自动选，跑到 coda 并截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9667;
const DIR = '_shots/PLAY3';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/ep-play3',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 100; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (x) => { try { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result?.value; } catch { return null; } };
  const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('  shot', n); } catch {} };
  const tap = async (x = 760, y = 660) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const clickText = async (txt) => ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()===${JSON.stringify(txt)});if(!a.length)return 'none';let n=a[0];for(let i=0;i<5&&n;i++){n.click&&n.click();n=n.parentElement;}return 'ok'})()`);
  const bodyTxt = async () => (await ev(`document.body.innerText.replace(/\\s+/g,' ')`)) || '';

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(9000);
  await tap(800, 500); await sleep(6000);
  await clickText('开始游戏');
  await sleep(4000);

  let choices = [], sawEnding = false;
  for (let i = 0; i < 1400; i++) {
    const n = await ev(`document.querySelectorAll('[class*="_Choose_item_"]').length`);
    if (n > 0) {
      const label = await ev(`(()=>{const a=document.querySelectorAll('[class*="_Choose_item_"]')[0];return (a.innerText||'').replace(/\\s+/g,'').slice(0,18)})()`);
      if (choices[choices.length - 1] !== label) { choices.push(label); console.log('  choice#' + choices.length + ':', label); }
      const pos = await ev(`(()=>{const a=[...document.querySelectorAll('[class*="_Choose_item_"]')][0];const r=a.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
      if (pos) { const c = JSON.parse(pos); if (c[0] > 0 && c[1] > 0) await tap(c[0], c[1]); }
      await sleep(450);
      continue;
    }
    const bt = await bodyTxt();
    if (/你想再来一次吗|【史料来源】|本作的虚构部分/.test(bt)) {
      console.log('  >>> CODA at iter', i);
      await sleep(1200); await shot('coda'); sawEnding = true; break;
    }
    if (/结局：|【结局】/.test(bt)) {
      console.log('  >>> ENDING CARD at iter', i, bt.slice(0, 50));
      await shot('ending-' + i); sawEnding = true;
    }
    if (i % 150 === 0 && i > 0) await shot('mid' + i);
    await tap();
    await sleep(330);
  }
  await sleep(1200);
  await shot('final');
  console.log('TOTAL_CHOICES:', choices.length);
  console.log('CHOICES:', choices.join(' | '));
  console.log('FINAL_BODY:', JSON.stringify((await bodyTxt()).slice(0, 220)));
  console.log('SAW_ENDING:', sawEnding);
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error('FATAL', e.message); try { proc.kill(); } catch {} process.exit(1); });
