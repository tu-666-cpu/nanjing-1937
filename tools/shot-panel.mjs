// 抓态势面板：选项用真实鼠标点、点击前先取中心坐标
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9461;
const TAG = process.argv[2] || 'PN';
const MAXSTEP = Number(process.argv[3] || 80);
const STRATEGY = Number(process.argv[4] || 0); // 0=第一 1=轮换 2=最后
mkdirSync('_shots', { recursive: true });
const LOG = `_shots/${TAG}-log.txt`;
writeFileSync(LOG, '');

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1600,900', '--hide-scrollbars',
  '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-' + TAG, '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = async () => { for (let i = 0; i < 60; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:5273/' }); await sleep(4000);
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`_shots/${TAG}-${n}.png`, Buffer.from(r.data, 'base64')); };
  const clickText = async (txt) => ev(`(()=>{const els=[...document.querySelectorAll('div,span,button')];const e=els.find(x=>x.children.length===0&&(x.textContent||'').trim()===${JSON.stringify(txt)});if(e){e.click();return true}return false})()`);
  await clickText('简体中文'); await sleep(900); await clickText('开始游戏'); await sleep(3000);

  const tap = async (x = 800, y = 600) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const PROBE = `(()=>{
    const c=document.getElementById('introContainer');
    const introVis = c && getComputedStyle(c).display!=='none';
    const all=[...document.querySelectorAll('[class*="_TextBox_main_"]')];
    let box=null;
    for(const b of all){const st=getComputedStyle(b);const r=b.getBoundingClientRect();
      if(st.display==='none'||st.visibility==='hidden') continue;
      if(r.width<4||r.height<4) continue;
      if(!b.querySelector('[class*="_TextBox_textElement"]')) continue; box=b;}
    let txt='';
    if(box){const o=box.querySelectorAll('[class*="_outer_"]'); if(o.length){for(const x of o) txt+=x.textContent||'';}}
    const ch=[...document.querySelectorAll('[class*="_Choose_"] button, [class*="_Choose_item"]')]
      .map(b=>{const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,t:(b.textContent||'').trim().slice(0,40)};})
      .filter(o=>o.w>40&&o.h>20);
    return {introVis, intro: introVis?(c.textContent||'').slice(0,40):'', txt: txt.slice(0,60),
      hud:(document.getElementById('day-hud')||{}).textContent, ch};
  })()`;

  let idx = 0;
  for (let i = 0; i < MAXSTEP; i++) {
    const st0 = await ev(PROBE);
    if (st0.ch && st0.ch.length) {
      const pick = STRATEGY === 0 ? st0.ch[0] : STRATEGY === 2 ? st0.ch[st0.ch.length - 1] : st0.ch[idx++ % st0.ch.length];
      await tap(pick.x, pick.y);
      await sleep(1600);
      appendFileSync(LOG, `CHOICE\t${st0.hud}\t${pick.t}\n`);
      const after = await ev(PROBE);
      appendFileSync(LOG, `  after: ch=${after.ch.length} txt=${after.txt.slice(0, 30)}\n`);
      continue;
    }
    await tap(); await sleep(950);
    const st = await ev(PROBE);
    if (st.introVis && st.intro.includes('态势')) {
      await sleep(4200); await shot('panel');
      console.log('PANEL OK step', i, st.intro, 'hud=', st.hud);
      ws.close(); proc.kill(); process.exit(0);
    }
    if (i % 20 === 0) appendFileSync(LOG, `${i}\t${st.hud}\t${st.txt}\n`);
  }
  console.log('no panel; log', LOG);
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
