// 线上诊断：捕获 console / exception / 失败请求，看开始游戏后为何黑屏
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9645;
const DIR = '_shots/DIAG';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-diag',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 80; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('Log.enable');
  const logs = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.consoleAPICalled') logs.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 300));
    if (m.method === 'Runtime.exceptionThrown') logs.push('[EXC] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
    if (m.method === 'Network.loadingFailed') logs.push(`[NETFAIL] ${m.params.errorText} ${m.params.type} ${m.params.requestId}`);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) logs.push(`[HTTP ${m.params.response.status}] ${m.params.response.url}`);
    if (m.method === 'Log.entryAdded') logs.push(`[LOG:${m.params.entry.level}] ${m.params.entry.text.slice(0, 200)}`);
  });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'EXC:' + r.exceptionDetails.text; return r.result?.value; };
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(9000);
  await tap(800, 500);
  await sleep(6000);
  console.log('--- 点开始游戏前日志 ---');
  console.log(logs.splice(0).join('\n') || '(空)');

  await ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='开始游戏');if(a[0]){let n=a[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}}return 1})()`);
  await sleep(12000);
  await shot('after-start-12s');
  console.log('\n--- 点开始游戏后 12s 日志 ---');
  console.log(logs.splice(0).join('\n') || '(空)');
  console.log('\nDOM_TEXT:', JSON.stringify((await ev('document.body.innerText')).slice(0, 200)));
  console.log('SCENE_STATE:', await ev(`(()=>{try{const g=window.$game||window.game||window;return JSON.stringify(Object.keys(window).filter(k=>/game|webgal|pixi/i.test(k)))}catch(e){return 'err'}})()`));
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error(e); try { proc.kill(); } catch {} process.exit(1); });
