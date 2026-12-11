// 探测 pixi 层级 DOM 结构 + 立绘容器变换
import { spawn } from 'node:child_process';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = 9351;
const PROFILE = 'D:/金陵1937：最后八天/_shots/prof' + PORT;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new','--disable-gpu','--hide-scrollbars','--mute-audio',
  '--remote-debugging-port='+PORT,'--user-data-dir='+PROFILE,'--window-size=1600,900',
  '--no-first-run','--no-default-browser-check', URL_], { stdio: 'ignore' });
let ws, id = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, {res, rej}); ws.send(JSON.stringify({id:i, method:m, params:p})); });
async function connect(){
  for (let i=0;i<40;i++){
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
const evaluate = async (expr) => (await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true})).result?.value;
(async()=>{
  await connect(); await send('Page.enable'); await send('Runtime.enable');
  await sleep(3000);
  // 点过标题
  for (const t of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type:t,x:800,y:400,button:'left',clickCount:1});
  await sleep(1200);
  for (const t of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type:t,x:800,y:400,button:'left',clickCount:1});
  await sleep(1500);
  for (let i=0;i<6;i++){ for (const t of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type:t,x:800,y:620,button:'left',clickCount:1}); await sleep(500); }
  const out = await evaluate(`(()=>{
    const res = { canvases: [], divs: [] };
    document.querySelectorAll('canvas').forEach(c=>{
      const r=c.getBoundingClientRect();
      res.canvases.push({id:c.id, cls:c.className, w:c.width, h:c.height, rect:[r.x|0,r.y|0,r.width|0,r.height|0], style:c.getAttribute('style')});
    });
    const walk=(el,d)=>{
      if(d>3) return;
      const r=el.getBoundingClientRect();
      if(el.id||el.className) res.divs.push({d, id:el.id||'', cls:(typeof el.className==='string'?el.className:'').slice(0,80), rect:[r.x|0,r.y|0,r.width|0,r.height|0]});
      [...el.children].forEach(c=>walk(c,d+1));
    };
    walk(document.body,0);
    return JSON.stringify(res);
  })()`);
  console.log(out);
  proc.kill(); process.exit(0);
})().catch(e=>{console.error('ERR',e.message);proc.kill();process.exit(1);});
