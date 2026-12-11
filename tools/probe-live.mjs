// 实拍：node tools/probe-live.mjs <tag> <clicks>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'LIVE';
const clicks = Number(process.argv[3] || 12);
const P = 9700 + Math.floor(Math.random() * 60);
const DIR = `${ROOT}/_shots/pl${P}`;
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
await tap(800, 450); await sleep(1500);
await send('Runtime.evaluate', { expression: `(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0]; if(b) b.click(); return !!b;})()`, returnByValue: true });
await sleep(2200);
for (let i = 0; i < clicks; i++) { await tap(800, 300); await sleep(900); }
await sleep(800);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`${ROOT}/_shots/${tag}.png`, Buffer.from(shot.data, 'base64'));
const info = await send('Runtime.evaluate', { expression: `(()=>{const b=[...document.querySelectorAll('[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();const r=b&&b.getBoundingClientRect();return JSON.stringify({txt:b?b.innerText.slice(0,120):null,rect:r?[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]:null});})()`, returnByValue: true });
console.log(tag, info.result.value);
ws.close(); proc.kill(); await sleep(300); process.exit(0);
