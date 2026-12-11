// 快进到结局并抓图：node tools/quick-end.mjs <tag>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT='D:/金陵1937：最后八天';
const tag=process.argv[2]||'QE';
const P=9330+Math.floor(Math.random()*50);
const DIR=`${ROOT}/_shots/qe${P}`;mkdirSync(DIR,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+P,'--user-data-dir='+DIR,'--window-size=1600,900','--no-first-run','http://127.0.0.1:5273/?v='+Date.now()],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}))});
for(let i=0;i<100;i++){try{const l=await(await fetch('http://127.0.0.1:'+P+'/json/list')).json();const pg=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(pg){ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result)}};break}}catch{}await sleep(300)}
if(!ws){proc.kill();process.exit(1)}
await send('Page.enable');await send('Runtime.enable');await sleep(4000);
const tap=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'});await sleep(20);await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(30);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})};
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});writeFileSync(`${ROOT}/_shots/${n}.png`,Buffer.from(r.data,'base64'))};
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result.value;
await tap(800,450);await sleep(2500);
for(let k=0;k<6;k++){if(await ev(`/LANGUAGE SELECT/.test(document.body.innerText)`)){await ev(`(()=>{const e=[...document.querySelectorAll('div')].find(d=>(d.innerText||'').trim()==='简体中文');if(e)e.click();return !!e})()`);await sleep(1500)}else break}
await ev(`(()=>{const b=[...document.querySelectorAll('div')].find(d=>(d.innerText||'').trim()==='开始游戏');if(b)b.click();return !!b})()`);
await sleep(2500);
// 开快进
await ev(`(()=>{const t=[...document.querySelectorAll('div,span')].find(d=>(d.innerText||'').trim()==='快进');if(t){t.click();return 'ff'}return 'no'})()`);
let step=0,shotsP=0,shotsE=0;
for(let i=0;i<420;i++){
  const st=await ev(`(()=>{const vis=e=>e&&e.offsetParent!==null;const items=[...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(e=>vis(e)&&e.innerText&&e.innerText.trim());const txt=document.body.innerText||'';return JSON.stringify({choice:items.length,rect:items.length?(()=>{const r=items[0].getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})():null,txt:txt.slice(0,200)})})()`);
  const s=JSON.parse(st);
  if(/史实复盘|谨以此作|纪念南京大屠杀/.test(s.txt)&&shotsE<2){await shot(`${tag}-coda`);shotsE++}
  if(/【十二月十三日/.test(s.txt)&&shotsP<2){await shot(`${tag}-ending`);shotsP++}
  if(/态势/.test(s.txt)&&shotsP<1){await shot(`${tag}-panel`);shotsP++}
  if(s.choice){await tap(s.rect[0],s.rect[1]);await sleep(500)}
  else{await tap(800,520);await sleep(120)}
  step=i;
  if(/谨以此作|纪念南京大屠杀/.test(s.txt)){await sleep(800);await shot(`${tag}-post`);break}
}
console.log(JSON.stringify({tag,step}));
proc.kill();
