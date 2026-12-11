import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const PORT = Number(process.argv[2] || 9601);
const URL = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PROF = path.join(process.cwd(), '_shots', 't3prof' + PORT);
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
console.log('IMG 元素:', await ev(`JSON.stringify([...document.images].map(i=>({src:i.currentSrc.split('/').pop(),cls:(i.className||'').toString().slice(0,40),box:[i.getBoundingClientRect().x|0,i.getBoundingClientRect().y|0,i.getBoundingClientRect().width|0,i.getBoundingClientRect().height|0]})),null,1)`));
console.log('含 logo 的 style 标签/规则:', await ev(`(()=>{const out=[];for(const ss of document.styleSheets){try{for(const r of ss.cssRules){if(r.cssText&&r.cssText.includes('logo'))out.push(r.cssText.slice(0,150));}}catch{}}return JSON.stringify(out,null,1);})()`));
console.log('::before 完整:', await ev(`(()=>{const el=document.querySelector('[class*="_Title_main_"]');const b=getComputedStyle(el,'::before');
return JSON.stringify({w:b.width,h:b.height,top:b.top,left:b.left,right:b.right,size:b.backgroundSize,pos:b.backgroundPosition,rep:b.backgroundRepeat,z:b.zIndex,filter:b.filter},null,1);})()`));
ws.close(); child.kill();
