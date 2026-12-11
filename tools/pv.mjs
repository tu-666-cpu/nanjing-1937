// 快照驱动：直接点标题→开始游戏，然后逐次点击并截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9361);
const SHOT_DIR = 'D:/金陵1937：最后八天/_shots';
const PROFILE = SHOT_DIR + '/prof' + PORT;
mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio',
  '--remote-debugging-port='+PORT,'--user-data-dir='+PROFILE,'--window-size=1600,900',
  '--no-first-run','--no-default-browser-check', URL_], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, {res, rej}); ws.send(JSON.stringify({id:i, method:m, params:p})); });
async function connect(){
  for (let i=0;i<60;i++){
    try{
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(t=>t.type==='page'&&t.webSocketDebuggerUrl);
      if(page){ ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
        ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){const{res,rej}=pending.get(m.id);pending.delete(m.id);m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);}};
        return; }
    }catch{}
    await sleep(300);
  }
  throw new Error('cdp fail');
}
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});
  if (r.exceptionDetails) return { __err: r.exceptionDetails.text };
  return r.result?.value;
};
async function tap(x,y){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'}); await sleep(20);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(30);
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
}
async function shot(name){ const {data}=await send('Page.captureScreenshot',{format:'png'}); writeFileSync(SHOT_DIR+'/'+name+'.png', Buffer.from(data,'base64')); }
async function pressText(label, exact=true){
  const expr = "(() => { const want="+JSON.stringify(label)+"; const els=[...document.querySelectorAll('div,button,span,a,li')].filter(e=>e.offsetParent!==null && (e.innerText||'').trim() && (e.innerText||'').trim().length<40 && ("+(exact?"(e.innerText||'').trim()===want":"(e.innerText||'').trim().includes(want)")+")); if(!els.length) return null; els.sort((a,b)=>a.children.length-b.children.length); els[0].click(); return true; })()";
  return await evaluate(expr);
}
const tag = process.argv[2] || 'pv';
const n = Number(process.argv[3] || 4);
(async()=>{
  await connect(); await send('Page.enable'); await send('Runtime.enable');
  await sleep(3400);
  for (let k=0;k<12;k++){
    const lang = await evaluate("(()=>/LANGUAGE SELECT/.test(document.body.innerText))()");
    if (lang){ await pressText('简体中文'); await sleep(1800); continue; }
    const ok = await pressText('开始游戏');
    if (ok){ await sleep(2200); break; }
    await sleep(700);
  }
  await sleep(2500);
  await shot(tag+'-0');
  for (let i=1;i<=n;i++){
    await tap(800, 620);
    await sleep(900);
    await shot(tag+'-'+i);
    const info = await evaluate("(()=>{const c=document.querySelector('canvas');const r=c.getBoundingClientRect();return JSON.stringify({txt:(document.querySelector('div[class*=TextBox_textElement_]')||{}).innerText?.slice(0,80)||'',rect:[r.x|0,r.y|0,r.width|0,r.height|0]})})()");
    console.log(i, info);
  }
  proc.kill(); process.exit(0);
})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
