import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const P=9900+Math.floor(Math.random()*80);
const PROF='D:/金陵1937：最后八天/_shots/pi'+P;
mkdirSync(PROF,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+PROF,'--window-size=1600,900','--no-first-run','http://127.0.0.1:5273/?v='+Date.now()],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function conn(){for(let i=0;i<80;i++){try{const l=await(await fetch(`http://127.0.0.1:${P}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)return{__err:(r.exceptionDetails.exception?.description||'').slice(0,200)};return r.result?.value;};
const tap=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});await sleep(15);await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(25);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const press=async t=>ev(`(()=>{const w=${JSON.stringify(t)};const e=[...document.querySelectorAll('div,button,span,a,li')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()===w);if(!e.length)return null;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return true;})()`);
(async()=>{await conn();await send('Page.enable');await send('Runtime.enable');await sleep(3800);
for(let k=0;k<24;k++){const st=await ev("(()=>document.body.innerText.replace(/\\s+/g,''))()");
 if(typeof st==='string'){ if(/LANGUAGESELECT/.test(st)){await press('简体中文');await sleep(1500);continue;}
  if(/开始游戏/.test(st)){if(await press('开始游戏')){await sleep(2800);break;}}
  if(/点击屏幕进入/.test(st)){await tap(800,500);await sleep(1700);continue;} }
 await tap(800,500);await sleep(1200);}
await sleep(1500);
console.log('DOM', await ev(`(()=>{const els=[...document.querySelectorAll('div')].filter(d=>/introContainer/.test(d.className||''));
 if(!els.length)return 'none'; return JSON.stringify(els.map(d=>{const r=d.getBoundingClientRect();const cs=getComputedStyle(d);
  return {cls:d.className,id:d.id,rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],pe:cs.pointerEvents,z:cs.zIndex,txt:(d.innerText||'').slice(0,30),kids:d.children.length};}));})()`));
console.log('--- try click container ---');
await ev(`(()=>{const d=document.querySelector('div[class*="introContainer"]'); if(d){d.click(); return 'clicked';} return 'no';})()`);
await sleep(1800);
console.log('BODY1', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,120))()"));
await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
await sleep(1800);
console.log('BODY2', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,120))()"));
await tap(760,760); await sleep(1800);
console.log('BODY3', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,120))()"));
const {data}=await send('Page.captureScreenshot',{format:'png'});writeFileSync('D:/金陵1937：最后八天/_shots/introprobe.png',Buffer.from(data,'base64'));
proc.kill();process.exit(0);})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
