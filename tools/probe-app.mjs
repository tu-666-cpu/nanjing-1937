import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const P=9801+Math.floor(Math.random()*60);
const PROF='D:/金陵1937：最后八天/_shots/pa'+P;
mkdirSync(PROF,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+PROF,'--window-size=1600,900','--no-first-run','http://127.0.0.1:5273/?v='+Date.now()],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function conn(){for(let i=0;i<80;i++){try{const l=await(await fetch(`http://127.0.0.1:${P}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)return{__err:(r.exceptionDetails.exception?.description||'').slice(0,300)};return r.result?.value;};
const tap=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});await sleep(15);await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(25);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const press=async t=>ev("(()=>{const w="+JSON.stringify(t)+";const e=[...document.querySelectorAll('div,button,span,a,li')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()===w);if(!e.length)return null;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return true;})()");
(async()=>{await conn();await send('Page.enable');await send('Runtime.enable');await sleep(3800);
for(let k=0;k<20;k++){const l=await ev("(()=>/LANGUAGE SELECT/.test(document.body.innerText))()");if(l){await press('简体中文');await sleep(1500);continue;}const ok=await press('开始游戏');if(ok){await sleep(2400);break;}await sleep(700);}
await sleep(2000);
console.log('keys', await ev("JSON.stringify(Object.keys(window.PIXIapp||{}))"));
console.log('stage', await ev("(()=>{const s=window.PIXIapp&&window.PIXIapp.stage;return JSON.stringify({type:typeof s,ctor:s&&s.constructor&&s.constructor.name,kids:s&&s.children&&s.children.length,stageW:window.PIXIapp&&window.PIXIapp.stageWidth});})()"));
console.log('kids', await ev("(()=>{const s=window.PIXIapp&&window.PIXIapp.stage;const k=(s&&s.children)||[];return JSON.stringify(k.map((c,i)=>[i,c&&c.constructor&&c.constructor.name,c&&c.key,c&&c.children&&c.children.length]));})()"));
console.log('body', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,240))()"));
console.log('tb', await ev("(()=>{const d=document.querySelector('div[class*=\"TextBox\"]');return d?d.className+' :: '+(d.innerText||'').slice(0,80):'none';})()"));
proc.kill();process.exit(0);})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
