// 重出 README 用的整套截图：node tools/shotset.mjs
// splash → 标题 → 推演规则 → 序章对白 → 首张决策卡 → 态势地图 → 第二张决策卡 → 日终态势面板
// 全程真实鼠标点击（不用 JS .click()，避免引擎事件层收不到）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9571;
const TAG = process.argv[2] || 'SET';
const MAXSTEP = Number(process.argv[3] || 260);
const DIR = `_shots/${TAG}`;
mkdirSync(DIR, { recursive: true });
const LOG = `_shots/${TAG}-log.txt`;
writeFileSync(LOG, '');

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-' + TAG,
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = async () => { for (let i = 0; i < 80; i++) { try { const j = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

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
  const nm=document.querySelector('div[class*="_TextBox_showName_"]');
  const ch=[...document.querySelectorAll('[class*="_Choose_"] button, [class*="_Choose_item"]')]
    .map(b=>{const r=b.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:r.width,h:r.height,t:(b.textContent||'').trim().slice(0,40)};})
    .filter(o=>o.w>40&&o.h>20);
  const title=!!document.querySelector('div[class*="_Title_main_"]');
  const te=document.querySelector('[class*="title-enter"]');
  const splash = !!te && getComputedStyle(te).display!=='none';
  return JSON.stringify({introVis, intro:introVis?(c.textContent||'').slice(0,50):'', txt:txt.slice(0,70),
    name:(nm&&nm.textContent||'').replace(/\s+/g,'').slice(0,6), ch, title, splash,
    hud:(document.getElementById('day-hud')||{}).textContent});
})()`;

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable');
  const ev = async (e) => JSON.parse((await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value || 'null');
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); };
  const tap = async (x = 800, y = 600) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const enter = async () => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  };

  await send('Page.navigate', { url: 'http://127.0.0.1:5273/?v=' + Date.now() });
  await sleep(3000);

  // 1) splash
  await sleep(600);
  await shot('00-splash');

  // 2) 点掉 splash → 标题页
  await tap(800, 500);
  for (let i = 0; i < 40; i++) { const st = await ev(PROBE); if (!st.splash) break; await sleep(350); }
  await sleep(1200);
  await shot('01-title');

  // 3) 开始游戏
  for (let k = 0; k < 8; k++) {
    const st = await ev(PROBE);
    if (!st.title) break;
    const b = await ev(`(()=>{const x=[...document.querySelectorAll('div[class*="_Title_button_"]')].find(e=>e.children.length===0&&(e.textContent||'').includes('开始游戏'));if(!x)return 'null';const r=x.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
    if (b) { await tap(b[0], b[1]); await sleep(2200); } else { await tap(800, 500); await sleep(1200); }
  }
  console.log('title gone');

  // 4) 推演规则（-hold intro，需要 Enter）
  for (let i = 0; i < 40; i++) { const st = await ev(PROBE); if (st.introVis) break; await enter(); await sleep(400); }
  await sleep(2200);
  await shot('02-rules');
  await enter(); await sleep(900);
  for (let i = 0; i < 40; i++) { const st = await ev(PROBE); if (!st.introVis) break; await enter(); await sleep(400); }
  await sleep(600);

  // 5) 序章对白：等到有台词且出现立绘
  for (let i = 0; i < 60; i++) { const st = await ev(PROBE); if (st.txt.length > 6) break; await tap(); await sleep(700); }
  await sleep(1500);
  await shot('03-dialogue');

  // 6) 推进到第一张决策卡
  let gotChoice = false, gotMap = false, gotPanel = false, shotChoice2 = false;
  for (let i = 0; i < MAXSTEP; i++) {
    const st = await ev(PROBE);
    if (st.introVis && st.intro.includes('态势')) { await sleep(4200); await shot('08-panel'); gotPanel = true; break; }
    if (st.ch && st.ch.length) {
      if (!gotChoice) { await sleep(1200); await shot('04-choice'); gotChoice = true; }
      else if (!shotChoice2 && gotMap) { await sleep(1200); await shot('07-choice2'); shotChoice2 = true; }
      await tap(st.ch[0].x, st.ch[0].y); await sleep(1700);
      continue;
    }
    // 地图页（有 map 背景的旁白段）：HUD 出现且无选项
    if (!gotMap && st.txt.length > 6 && st.txt.includes('汤山')) { await sleep(1200); await shot('06-scene'); }
    await tap(); await sleep(900);
    const st2 = await ev(PROBE);
    if (!gotMap && st2.txt.length > 10 && (st2.hud || '').length > 0 && i > 30) { }
  }
  appendFileSync(LOG, `choice=${gotChoice} map=${gotMap} panel=${gotPanel}\n`);
  console.log(`choice=${gotChoice} panel=${gotPanel}`);
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
