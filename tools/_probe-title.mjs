import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT='D:/金陵1937：最后八天'; const P=9750; const SHOT=ROOT+'/_shots';
mkdirSync(SHOT+'/pt'+P,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+SHOT+'/pt'+P,'--window-size=1600,900','--no-first-run',`http://127.0.0.1:5273/?v=`+Date.now()],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function conn(){for(let i=0;i<80;i++){try{const l=await(await fetch(`http://127.0.0.1:${P}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)return{__err:(r.exceptionDetails.exception?.description||'').slice(0,300)};return r.result?.value;};
await conn();await send('Page.enable');await send('Runtime.enable');await sleep(4000);
// 点屏
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:800,y:500,button:'left',clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:800,y:500,button:'left',clickCount:1});
await sleep(2500);
console.log('TEXT', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,400))()"));
console.log('CLICKABLE', await ev(`(()=>{const out=[];document.querySelectorAll('div,button,span,li,a').forEach(x=>{if(x.offsetParent===null)return;const t=(x.innerText||'').trim();if(!t||t.length>30)return;if(x.children.length>1)return;const r=x.getBoundingClientRect();if(r.width<5||r.height<5)return;out.push([t.slice(0,24),Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),x.className.slice(0,40)]);});return JSON.stringify(out.slice(0,40));})()`));
const {data}=await send('Page.captureScreenshot',{format:'png'});writeFileSync(SHOT+'/title-probe.png',Buffer.from(data,'base64'));
proc.kill();process.exit(0);
