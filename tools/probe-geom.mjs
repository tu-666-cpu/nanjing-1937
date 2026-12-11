// 布局几何探针：node tools/probe-geom.mjs [tag]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'GEOM';
const P = 9600 + Math.floor(Math.random() * 60);
const DIR = `${ROOT}/_shots/pg${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+DIR,'--window-size=1600,900','--no-first-run','--no-default-browser-check','http://127.0.0.1:5273/?v='+Date.now()], { stdio: 'ignore' });
let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
for (let i = 0; i < 100; i++) { try { const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json(); const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } }; break; } } catch {} await sleep(300); }
if (!ws) { proc.kill(); process.exit(1); }
const tap = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 }); await sleep(30); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(50); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
await send('Page.enable');
await sleep(6500);
await tap(800, 450); await sleep(1600);
await send('Runtime.evaluate', { expression: `(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0]; if(b) b.click(); return !!b;})()`, returnByValue: true });
await sleep(2400);
for (let i = 0; i < 6; i++) { await tap(800, 700); await sleep(1100); }
await sleep(1200);
const r = await send('Runtime.evaluate', { expression: `(()=>{
  const out={vw:innerWidth,vh:innerHeight,items:[]};
  const push=(k,e)=>{if(!e)return;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);out.items.push({k,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),pos:cs.position,disp:cs.display,op:cs.opacity});};
  push('textbox', [...document.querySelectorAll('[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop());
  push('choose', document.querySelector('[class*="_Choose_Main_"]'));
  push('canvas', document.querySelector('canvas'));
  document.querySelectorAll('canvas').forEach((c,i)=>push('canvas'+i,c));
  out.ids=[...document.querySelectorAll('[id]')].map(e=>e.id).slice(0,40);
  out.cls=[...document.querySelectorAll('div')].map(e=>e.className).filter(s=>typeof s==='string'&&s).slice(0,40);
  return JSON.stringify(out);
})()`, returnByValue: true });
console.log(r.result.value);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`${ROOT}/_shots/${tag}.png`, Buffer.from(shot.data, 'base64'));
ws.close(); proc.kill(); await sleep(300); process.exit(0);
