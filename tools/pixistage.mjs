import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9421);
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
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception?.description||'').slice(0,400) };
  return r.result?.value;
};
async function tap(x,y){
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(30);
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
}
async function pressText(label){
  const expr = "(() => { const want="+JSON.stringify(label)+"; const els=[...document.querySelectorAll('div,button,span,a,li')].filter(e=>e.offsetParent!==null && (e.innerText||'').trim() && (e.innerText||'').trim().length<40 && (e.innerText||'').trim()===want); if(!els.length) return null; els.sort((a,b)=>a.children.length-b.children.length); els[0].click(); return true; })()";
  return await evaluate(expr);
}
async function shot(name){ const {data}=await send('Page.captureScreenshot',{format:'png'}); writeFileSync(SHOT_DIR+'/'+name+'.png', Buffer.from(data,'base64')); }

const DUMP = `(() => {
  const app = window.__PIXI_APP__;
  if (!app) return 'no app';
  const lines = [];
  const walk = (obj, depth) => {
    if (!obj || depth > 4) return;
    const kids = obj.children || [];
    for (const c of kids) {
      let info = '';
      try {
        const b = c.getBounds ? c.getBounds() : null;
        const t = c.texture && c.texture.width ? (c.texture.width + 'x' + c.texture.height) : '';
        info = [c.constructor && c.constructor.name, 'a=' + (c.alpha ?? ''), 'vis=' + (c.visible ?? ''),
          b ? ('b=' + Math.round(b.x) + ',' + Math.round(b.y) + ',' + Math.round(b.width) + 'x' + Math.round(b.height)) : 'b=?',
          's=' + (c.scale ? Math.round(c.scale.x*1000)/1000 : ''), 'xy=' + (c.x!==undefined?Math.round(c.x)+','+Math.round(c.y):''), t].join(' ');
        if (c.getBounds) lines.push('  '.repeat(depth) + info);
      } catch(e) {}
      walk(c, depth+1);
    }
  };
  walk(app.stage, 0);
  const c = document.querySelector('#pixiCanvas');
  const r = c ? c.getBoundingClientRect() : null;
  return JSON.stringify({ canvas: r ? [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)] : null, lines: lines.slice(0, 60) }, null, 1);
})()`;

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
  await sleep(2000);
  const n = Number(process.argv[2] || 4);
  for (let i=0;i<=n;i++){
    if (i>0){ await tap(800, 620); await sleep(1200); }
    const d = await evaluate(DUMP);
    console.log('=== step', i);
    console.log(typeof d === 'string' ? d : JSON.stringify(d));
    await shot('px-'+i);
  }
  proc.kill(); process.exit(0);
})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
