// 视觉校验：进游戏 → 跳过 intro（Enter）→ 到有立绘的对话 → 截图 + dump 立绘包围盒 + 文本框几何
// 用法: node tools/verify.mjs <tag> [extraClicks] [urlPort]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'V';
const extra = Number(process.argv[3] || 0);
const PORT = process.argv[4] || '5273';
const P = 9700 + Math.floor(Math.random() * 200);
const SHOT = ROOT + '/_shots';
const PROF = SHOT + '/vf' + P;
mkdirSync(PROF, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + P, '--user-data-dir=' + PROF,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  `http://127.0.0.1:${PORT}/?v=` + Date.now(),
], { stdio: 'ignore' });

let ws, id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
async function conn() {
  for (let i = 0; i < 80; i++) {
    try {
      const l = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json();
      const p = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (p) {
        ws = new WebSocket(p.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.id && pend.has(m.id)) {
            const { res, rej } = pend.get(m.id); pend.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
          }
        };
        return;
      }
    } catch {}
    await sleep(300);
  }
  throw new Error('cdp');
}
const ev = async (e) => {
  const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception?.description || '').slice(0, 300) };
  return r.result?.value;
};
const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(15);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(25);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};
const key = async (k, code, vk) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await sleep(30);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
};
const enter = () => key('Enter', 'Enter', 13);
const press = async (t) => ev(`(()=>{const w=${JSON.stringify(t)};const e=[...document.querySelectorAll('div,button,span,a,li')].filter(x=>x.offsetParent!==null&&(x.innerText||'').trim()===w);if(!e.length)return null;e.sort((a,b)=>a.children.length-b.children.length);e[0].click();return true;})()`);
const shot = async (n) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(SHOT + '/' + n + '.png', Buffer.from(data, 'base64'));
};

const BOX = `(()=>{
 const p=(window.PIXIapp&&window.PIXIapp.currentApp)||window.PIXIapp; if(!p||!p.stage)return 'no app';
 const out=[];
 const walk=(o,d)=>{ if(!o||d>5||out.length>60)return;
   let b=null; try{const g=o.getBounds(); if(g&&isFinite(g.width)&&g.width>0) b=[Math.round(g.x),Math.round(g.y),Math.round(g.width),Math.round(g.height)];}catch(e){}
   let tex=''; try{tex=o.texture&&o.texture.width?o.texture.width+'x'+o.texture.height:'';}catch(e){}
   if(b||tex) out.push({d,ctor:(o.constructor&&o.constructor.name)||'',tex,b,vis:o.visible!==false,a:o.alpha});
   const ch=o.children||[]; for(let i=0;i<ch.length;i++) walk(ch[i],d+1); };
 walk(p.stage,0);
 let rect=null; const c=document.querySelector('canvas');
 if(c){const r=c.getBoundingClientRect(); rect=[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),c.width,c.height];}
 const fc=window.PIXIapp&&window.PIXIapp.figureContainer;
 let fb=null; try{const g=fc.getBounds(); fb=[Math.round(g.x),Math.round(g.y),Math.round(g.width),Math.round(g.height)];}catch(e){}
 return JSON.stringify({rect,figBounds:fb,n:out.length,out});})()`;
const TXT = `(()=>{const d=document.querySelector('div[class*="_TextBox_main_"]'); if(!d)return 'no textbox';
 const r=d.getBoundingClientRect(); const cs=getComputedStyle(d);
 const nm=document.querySelector('div[class*="_TextBox_showName_"]');
 const nb=nm?nm.getBoundingClientRect():null;
 return JSON.stringify({box:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],
  pad:cs.padding,minH:cs.minHeight,bg:cs.background.slice(0,80),cls:d.className,
  nameBox:nb?[Math.round(nb.x),Math.round(nb.y),Math.round(nb.width),Math.round(nb.height)]:null,
  name:(nm&&nm.innerText)||'',txt:(d.innerText||'').slice(0,70)});})()`;

(async () => {
  await conn();
  await send('Page.enable'); await send('Runtime.enable');
  await sleep(4000);
  // 落地页 → 标题页
  for (let k = 0; k < 10; k++) {
    const st = await ev("(()=>document.body.innerText.replace(/\\s+/g,''))()");
    if (typeof st === 'string' && /开始游戏/.test(st)) break;
    if (typeof st === 'string' && /LANGUAGESELECT/.test(st)) { await press('简体中文'); await sleep(1200); continue; }
    await tap(800, 500); await sleep(1200);
  }
  const started = await press('开始游戏');
  console.log('started', started);
  await sleep(3000);
  // 跳过 -hold intro：Enter 有效；以 TextBox 出现为停止条件
  for (let i = 0; i < 16; i++) {
    const has = await ev("(()=>{const d=document.querySelector('div[class*=\"_TextBox_main_\"]');return !!(d&&(d.innerText||'').trim().length>0);})()");
    if (has) break;
    await enter(); await sleep(1200);
  }
  await sleep(1200);
  for (let i = 0; i < extra; i++) { await tap(800, 620); await sleep(1100); }
  await sleep(700);
  await shot(tag);
  console.log('BODY', await ev("(()=>document.body.innerText.replace(/\\n+/g,' | ').slice(0,240))()"));
  console.log('BOX', await ev(BOX));
  console.log('TXT', await ev(TXT));
  proc.kill(); process.exit(0);
})().catch((e) => { console.error('ERR', e.message); proc.kill(); process.exit(1); });
