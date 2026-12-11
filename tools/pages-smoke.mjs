// 线上冒烟测试 v2：用 JS 直接触发按钮 click（避免 PIXI 缩放导致的坐标错位）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TAG = process.argv[2] || 'PAGES';
const URL = process.argv[3] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9644;
const DIR = `_shots/${TAG}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-' + TAG,
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 80; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const errors = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Network.loadingFailed') errors.push(`FAIL ${m.params.errorText} ${m.params.type}`);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push(`HTTP ${m.params.response.status} ${m.params.response.url.slice(0, 80)}`);
  });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'EXC:' + r.exceptionDetails.text; return r.result?.value; };
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const enter = async () => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  };
  const clickText = async (txt) => ev(`(()=>{const all=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()===${JSON.stringify(txt)});if(!all.length)return 'none';let n=all[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}return 'ok'})()`);

  console.log('open', URL);
  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(9000);
  await shot('a-splash');

  await tap(800, 500);
  await sleep(6000);
  await shot('b-title');

  console.log('click 开始游戏 ->', await clickText('开始游戏'));
  await sleep(6000);
  await shot('c-after-start');

  for (let i = 0; i < 10; i++) { await enter(); await sleep(1300); }
  await shot('d-intro');

  for (let i = 0; i < 8; i++) { await tap(800, 600); await sleep(1300); }
  await shot('e-play');

  console.log('TEXT:', JSON.stringify(await ev(`(()=>{const o=document.querySelectorAll('[class*="_TextBox_main_"]');let s='';for(const x of o)s+=x.textContent||'';return s.slice(0,100)})()`)));
  console.log('ERRORS:', errors.length ? [...new Set(errors)].slice(0, 15).join('\n  ') : 'none');
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
