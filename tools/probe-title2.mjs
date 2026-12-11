import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const PORT = Number(process.argv[2] || 9591);
const URL = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PROF = path.join(process.cwd(), '_shots', 't2prof' + PORT);
fs.rmSync(PROF, { recursive: true, force: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jget = (p) => new Promise((res, rej) => {
  http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => { let d=''; r.on('data',c=>d+=c); r.on('end',()=>{try{res(JSON.parse(d))}catch{rej(new Error('bad'))}}); }).on('error', rej);
});
const child = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROF}`,
   '--window-size=1600,900', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pend = new Map();
let ts = null;
for (let i=0;i<60;i++){ try{ ts = await jget('/json/list'); if(ts?.length) break; }catch{} await sleep(250); }
ws = new WebSocket(ts.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const n=++id;pend.set(n,r);ws.send(JSON.stringify({id:n,method,params}));});
const ev=async(expr)=>(await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true})).result?.result?.value;
await send('Page.enable');
await send('Page.navigate',{url:URL});
await sleep(4000);
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:800,y:450});
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:800,y:450,button:'left',clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:800,y:450,button:'left',clickCount:1});
await sleep(3000);
console.log('匹配 Title_main 的元素数:', await ev(`document.querySelectorAll('[class*="_Title_main_"]').length`));
console.log(await ev(`(()=>{const out=[];for(const el of document.querySelectorAll('[class*="_Title_main_"]')){
 const cs=getComputedStyle(el);const be=getComputedStyle(el,'::before');const r=el.getBoundingClientRect();
 out.push({cls:el.className,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),before:{content:be.content,w:be.width,h:be.height,top:be.top,bgi:be.backgroundImage.slice(0,60)}});}
 return JSON.stringify(out,null,1);})()`));
console.log('所有带 logo.png 背景的元素:', await ev(`(()=>{const out=[];
 for(const el of document.querySelectorAll('*')){const cs=getComputedStyle(el);
  if(cs.backgroundImage.includes('logo.png')){const r=el.getBoundingClientRect();
   out.push({tag:el.tagName,cls:(el.className||'').toString().slice(0,44),box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],size:cs.backgroundSize,blend:cs.mixBlendMode,op:cs.opacity});}}
 return JSON.stringify(out,null,1);})()`));
ws.close(); child.kill();
