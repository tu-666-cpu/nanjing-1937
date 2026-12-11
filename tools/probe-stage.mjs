// dump PIXI 舞台树 + 每层 getBounds，用来定位立绘真实像素位置
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const P=9561+Math.floor(Math.random()*30);
const SHOT='D:/金陵1937：最后八天/_shots', PROF=SHOT+'/ps'+P;
mkdirSync(PROF,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+PROF,'--window-size=1600,900','--no-first-run','http://127.0.0.1:5273/?v='+Date.now()],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}));});
async function conn(){for(let i=0;i<60;i++){try{const l=await(await fetch(`http://127.0.0.1:${P}/json/list`)).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};return;}}catch{}await sleep(300);}throw new Error('cdp');}
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)return{__err:(r.exceptionDetails.exception?.description||'').slice(0,400)};return r.result?.value;};
const tap=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});await sleep(20);await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(30);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const press=async t=>ev("(()=>{const w="+JSON.stringify(t)+";const e=[...document.querySelectorAll('div,button,span,a,li')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()===w);if(!e.length)return null;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return true;})()");
const DUMP=`(()=>{const out=[];const p=window.PIXIapp;if(!p)return 'no PIXIapp';
 const walk=(o,d,path)=>{ if(d>3||out.length>90)return; let b=null; try{const g=o.getBounds();b=[Math.round(g.x),Math.round(g.y),Math.round(g.width),Math.round(g.height)];}catch(e){}
  out.push({p:path,ctor:(o.constructor&&o.constructor.name)||'',key:o.key||o.name||'',tex:o.texture&&o.texture.width?o.texture.width+'x'+o.texture.height:'',x:Math.round(o.x),y:Math.round(o.y),sx:o.scale?Math.round(o.scale.x*1e3)/1e3:null,b,kids:(o.children||[]).length});
  (o.children||[]).forEach((c,i)=>walk(c,d+1,path+'/'+(c.key||c.name||i))); };
 walk(p.stage,0,'stage'); return JSON.stringify({stage:[p.stageWidth,p.stageHeight, p.screen&&p.screen.width, p.screen&&p.screen.height],n:out.length,out});})()`;
(async()=>{await conn();await send('Page.enable');await send('Runtime.enable');await sleep(3600);
for(let k=0;k<16;k++){const l=await ev("(()=>/LANGUAGE SELECT/.test(document.body.innerText))()");if(l){await press('简体中文');await sleep(1500);continue;}const ok=await press('开始游戏');if(ok){await sleep(2200);break;}await sleep(700);}
await sleep(2500);
for(let i=0;i<4;i++){await tap(800,620);await sleep(800);}
console.log('STAGE', await ev(DUMP));
const {data}=await send('Page.captureScreenshot',{format:'png'});writeFileSync(SHOT+'/probe-stage.png',Buffer.from(data,'base64'));
proc.kill();process.exit(0);})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
