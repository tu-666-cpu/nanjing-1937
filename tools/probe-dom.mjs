// 定位实际承载台词的 DOM 节点，输出其结构与文本
import { spawn } from 'node:child_process';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9379, URL_ = 'http://127.0.0.1:5273/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + PORT, '--user-data-dir=D:/金陵1937：最后八天/_shots/prof' + PORT,
  '--window-size=1600,900', '--no-first-run', URL_], { stdio: 'ignore' });
let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
for (let i = 0; i < 80; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const p = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (p) {
      ws = new WebSocket(p.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
      break;
    }
  } catch { }
  await sleep(300);
}
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result?.value; };
const click = async () => { for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type: t, x: 800, y: 420, button: 'left', clickCount: 1 }); };
await sleep(4500);
await ev(`document.querySelectorAll('div[class*="_Title_button_"]')[0].click()`); await sleep(1500);
await ev(`[...document.querySelectorAll('div[class*="langSelectButton"]')].find(e=>e.textContent.includes('简体'))?.click()`); await sleep(1500);
await ev(`document.querySelectorAll('div[class*="_Title_button_"]')[0].click()`); await sleep(3000);
for (let k = 0; k < 5; k++) { await click(); await sleep(2000); }
const info = await ev(`(()=>{
  const all=[...document.querySelectorAll('*')];
  const hit=all.filter(e=>e.children.length===0 && e.textContent.trim().length>6 && /[\u4e00-\u9fa5]/.test(e.textContent));
  return hit.slice(0,6).map(e=>({tag:e.tagName, cls:String(e.className).slice(0,60), txt:e.textContent.slice(0,40), parent:e.parentElement?String(e.parentElement.className).slice(0,60):''}));
})()`);
console.log('LEAF', JSON.stringify(info, null, 1));
const n = await ev(`document.querySelectorAll('span').length`);
console.log('span total', n);
const one = await ev(`(()=>{const s=[...document.querySelectorAll('span')].find(e=>/[\u4e00-\u9fa5]/.test(e.textContent));return s?s.parentElement.outerHTML.slice(0,1200):'none'})()`);
console.log('ONE', one);
process.exit(0);
