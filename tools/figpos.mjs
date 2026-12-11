import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT=Number(process.env.CDP_PORT||9441);
const SHOT='D:/金陵1937：最后八天/_shots', PROF=SHOT+'/prof'+PORT;
mkdirSync(PROF,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+PORT,'--user-data-dir='+PROF,'--window-size=1600,900','--no-first-run',(process.env.GAME_URL||'http://127.0.0.1:5273/')],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function conn(){for(let i=0;i<60;i++){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)return{__err:(r.exceptionDetails.exception?.description||'').slice(0,300)};return r.result?.value;};
const tap=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(30);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const press=async t=>ev("(()=>{const w="+JSON.stringify(t)+";const e=[...document.querySelectorAll('div,button,span,a,li')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()===w);if(!e.length)return null;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return true;})()");
const D=`(()=>{const p=window.PIXIapp;const fc=p&&p.figureContainer;const out=[];if(fc){(fc.children||[]).forEach(c=>{let b=null;try{const g=c.getBounds();b=[Math.round(g.x),Math.round(g.y),Math.round(g.width),Math.round(g.height)];}catch(e){}out.push({ctor:c.constructor&&c.constructor.name,x:Math.round(c.x),y:Math.round(c.y),sx:c.scale?Math.round(c.scale.x*1e3)/1e3:null,sy:c.scale?Math.round(c.scale.y*1e3)/1e3:null,px:c.pivot?Math.round(c.pivot.x):null,py:c.pivot?Math.round(c.pivot.y):null,ax:c.anchor?c.anchor.x:null,tex:c.texture&&c.texture.width?c.texture.width+'x'+c.texture.height:null,b,kids:(c.children||[]).length});});}return JSON.stringify({stage:[p&&p.stageWidth,p&&p.stageHeight],n:out.length,out});})()`;
(async()=>{await conn();await send('Page.enable');await send('Runtime.enable');await sleep(3400);
for(let k=0;k<14;k++){const l=await ev("(()=>/LANGUAGE SELECT/.test(document.body.innerText))()");if(l){await press('简体中文');await sleep(1600);continue;}const ok=await press('开始游戏');if(ok){await sleep(2000);break;}await sleep(700);}
await sleep(2500);
console.log('A',await ev(D));
for(let i=0;i<3;i++){await tap(800,620);await sleep(900);}
console.log('B',await ev(D));
const {data}=await send('Page.captureScreenshot',{format:'png'});writeFileSync(SHOT+'/figpos.png',Buffer.from(data,'base64'));
proc.kill();process.exit(0);})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
