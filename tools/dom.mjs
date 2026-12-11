// 打开游戏并 dump 文本框 DOM 结构
import { spawn } from 'node:child_process';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT=9377, URL_='http://127.0.0.1:5273/';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const proc=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio','--remote-debugging-port='+PORT,'--user-data-dir=D:/金陵1937：最后八天/_shots/prof'+PORT,'--window-size=1600,900','--no-first-run',URL_],{stdio:'ignore'});
let ws,id=0;const pend=new Map();
const send=(m,p={})=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p}))});
for(let i=0;i<80;i++){try{const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const{res,rej}=pend.get(m.id);pend.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result)}};break}}catch{}await sleep(300)}
const ev=async(x)=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});return r.result?.value};
await sleep(4000);
// 进游戏
await ev(`document.querySelectorAll('div[class*="_Title_button_"]')[0].click()`);
await sleep(1200);
const btns=await ev(`[...document.querySelectorAll('div[class*="langSelectButton"]')].map(e=>e.textContent.trim()+'@'+JSON.stringify(e.getBoundingClientRect()))`);
console.log('LANGS',btns);
await ev(`[...document.querySelectorAll('div[class*="langSelectButton"]')].find(e=>e.textContent.includes('简体'))?.click()`);
await sleep(1500);
await ev(`document.querySelectorAll('div[class*="_Title_button_"]')[0].click()`);
await sleep(2500);
for(let k=0;k<8;k++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:800,y:400});await send('Input.dispatchMouseEvent',{type:'mousePressed',x:800,y:400,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:800,y:400,button:'left',clickCount:1});await sleep(1600)}
const dump=await ev(`(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');if(!t)return 'no textbox';return t.outerHTML.slice(0,3000)})()`);
console.log("OUTER",dump);const inner=await ev(`(()=>{const t=document.querySelector("div[class*=_TextBox_main_]");return t? t.innerHTML.slice(0,2000):"none"})()`);console.log("INNER",inner);
const cnt=await ev(`document.querySelectorAll('div[class*="textElement"]').length`);
console.log('textElement count',cnt);
proc.kill();process.exit(0);
