// 稳健版 pixi 舞台 dump：逐节点 try/catch
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = Number(process.env.CDP_PORT || 9381);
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
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception?.description||'').slice(0,200) };
  return r.result?.value;
};
async function tap(x,y){
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'}); await sleep(20);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(30);
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
}
async function pressText(label){
  const expr = "(() => { const want="+JSON.stringify(label)+"; const els=[...document.querySelectorAll('div,button,span,a,li')].filter(e=>e.offsetParent!==null && (e.innerText||'').trim() && (e.innerText||'').trim().length<40 && (e.innerText||'').trim()===want); if(!els.length) return null; els.sort((a,b)=>a.children.length-b.children.length); els[0].click(); return true; })()";
  return await evaluate(expr);
}
const DUMP = `(() => {
  const cands = ['PIXIapp','__PIXI_APP__','PIXI'];
  const found = cands.filter(k => window[k]);
  const app = window.PIXIapp || window.__PIXI_APP__;
  if (!app || !app.stage) return JSON.stringify({ globals: Object.keys(window).filter(k=>/pixi|webgal|game/i.test(k)), found });
  const out = [];
  const walk = (node, path, d) => {
    if (d > 5 || out.length > 60) return;
    let rec = { p: path, t: '', x: 0, y: 0, sx: 1, a: 1, w: 0, h: 0, tx: false };
    try { rec.t = node.constructor && node.constructor.name || ''; } catch(e){}
    try { rec.x = Math.round(node.x); rec.y = Math.round(node.y); } catch(e){}
    try { rec.sx = Math.round((node.scale && node.scale.x || 1) * 1000) / 1000; } catch(e){}
    try { rec.a = node.alpha; } catch(e){}
    try { rec.w = Math.round(node.width); rec.h = Math.round(node.height); } catch(e){}
    try { rec.tx = !!node.texture; } catch(e){}
    out.push(rec);
    let kids = [];
    try { kids = node.children || []; } catch(e){}
    kids.forEach((c, i) => walk(c, path + '/' + i, d + 1));
  };
  walk(app.stage, 'S', 0);
  return JSON.stringify({ globals: found, nodes: out });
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
  await sleep(3000);
  const n = Number(process.argv[2] || 2);
  for (let i=0;i<=n;i++){
    console.log('=== step', i);
    console.log(await evaluate(DUMP));
    if (i < n) { await tap(800, 620); await sleep(1200); }
  }
  proc.kill(); process.exit(0);
})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
