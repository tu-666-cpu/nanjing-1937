import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_=process.env.GAME_URL||'http://127.0.0.1:5273/';
const PORT=Number(process.env.CDP_PORT||9377);
const SHOT='D:/金陵1937：最后八天/_shots';
mkdirSync(SHOT+'/prof'+PORT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+PORT,'--user-data-dir='+SHOT+'/prof'+PORT,'--window-size=1600,900','--no-first-run','--no-default-browser-check',URL_],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function connect(){for(let i=0;i<60;i++){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.exceptionDetails?{__err:r.exceptionDetails.text}:r.result?.value;};
const shot=async n=>{const{data}=await send('Page.captureScreenshot',{format:'png'});writeFileSync(SHOT+'/'+n+'.png',Buffer.from(data,'base64'));};
await connect();await send('Page.enable');await send('Runtime.enable');await sleep(3200);
for(let k=0;k<14;k++){const lang=await ev("(()=>/LANGUAGE SELECT/.test(document.body.innerText))()");if(lang){await ev("(()=>{const e=[...document.querySelectorAll('div,button')].find(x=>(x.innerText||'').trim()==='简体中文');if(e)e.click();return 1})()");await sleep(1600);continue;}
 const ok=await ev("(()=>{const e=[...document.querySelectorAll('div,button')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()==='开始游戏');if(!e.length)return 0;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return 1})()");
 if(ok){await sleep(2200);break;} await sleep(700);}
await sleep(2000);
for(let i=0;i<6;i++){await send('Input.dispatchMouseEvent',{type:'mousePressed',x:800,y:600,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:800,y:600,button:'left',clickCount:1});await sleep(800);}
const info=await ev(`(()=>{
 const out={};
 const c=document.querySelector('canvas'); if(c){const r=c.getBoundingClientRect(); out.canvas=[r.x|0,r.y|0,r.width|0,r.height|0];}
 const tb=document.querySelector('div[class*="_TextBox_main_"]');
 if(tb){const r=tb.getBoundingClientRect(); out.textbox=[r.x|0,r.y|0,r.width|0,r.height|0]; out.tbClass=tb.className; out.tbText=(tb.innerText||'').slice(0,40);}
 const tx=document.querySelector('div[class*="_TextBox_textElement_"]');
 if(tx){const r=tx.getBoundingClientRect(); out.textEl=[r.x|0,r.y|0,r.width|0,r.height|0]; out.fs=getComputedStyle(tx).fontSize; out.lh=getComputedStyle(tx).lineHeight;}
 const cs=tb?getComputedStyle(tb):null; if(cs){out.pad=cs.padding; out.minH=cs.minHeight;}
 out.win=[innerWidth,innerHeight];
 return JSON.stringify(out);})()`);
console.log(info);
await shot('geom');
proc.kill();process.exit(0);
