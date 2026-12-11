// 最终线上验收：跑完整流程 + 抓全部 404 / 控制台错误
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.argv[2] || 'https://tu-666-cpu.github.io/nanjing-1937/';
const P = 9655;
const DIR = '_shots/FINAL';
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--window-size=1600,900',
  '--hide-scrollbars', '--mute-audio', '--user-data-dir=' + process.cwd() + '/_toolchain/edge-prof-final',
  '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });

const list = async () => { for (let i = 0; i < 100; i++) { try { const j = await (await fetch(`http://127.0.0.1:${P}/json/list`)).json(); const p = j.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(300); } throw new Error('no target'); };
function cdp(ws) { let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } }); return (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)); ws.send(JSON.stringify({ id: i, method, params })); }); }

const main = async () => {
  const t = await list(); const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  const send = cdp(ws); await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('Log.enable');
  const bad = []; const exc = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) bad.push(`${m.params.response.status} ${m.params.response.url}`);
    if (m.method === 'Runtime.exceptionThrown') exc.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      const tx = m.params.entry.text || '';
      if (!/favicon|manifest|WebSocket|404/i.test(tx)) exc.push('LOGERR ' + tx.slice(0, 160));
    }
  });
  const ev = async (x) => { try { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result?.value; } catch { return null; } };
  const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${DIR}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('shot', n); } catch {} };
  const tap = async (x = 800, y = 500) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const enter = async () => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
  };

  await send('Page.navigate', { url: URL + '?v=' + Date.now() });
  await sleep(10000);
  await shot('1-splash');
  await tap(800, 500); await sleep(6500);
  await shot('2-title');
  await ev(`(()=>{const a=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim()==='开始游戏');if(a[0]){let n=a[0];for(let i=0;i<4&&n;i++){n.click&&n.click();n=n.parentElement;}}return 1})()`);

  let choiceSeen = 0, maxStep = 60;
  for (let i = 0; i < maxStep; i++) {
    await sleep(1500);
    const n = await ev(`document.querySelectorAll('[class*="_Choose_item_"]').length`);
    if (n > 0) {
      choiceSeen++;
      await shot(`3-choice-${choiceSeen}`);
      const pos = await ev(`(()=>{const a=[...document.querySelectorAll('[class*="_Choose_item_"]')][0];const r=a.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
      if (pos) { const c = JSON.parse(pos); await tap(c[0], c[1]); }
      await sleep(4000);
      if (choiceSeen >= 3) break;
    } else { if (i % 2 === 0) await enter(); else await tap(800, 600); }
  }
  await sleep(4000);
  await shot('4-after');
  console.log('CHOICES_SEEN:', choiceSeen);
  console.log('TEXT:', JSON.stringify(await ev(`(()=>{const m=document.querySelector('[class*="_TextBox_main_"]');return m?(m.innerText||'').replace(/\\s+/g,' ').slice(0,90):'NO'})()`)));
  console.log('BAD_REQUESTS:', bad.length ? [...new Set(bad)].join('\n  ') : 'none');
  console.log('EXCEPTIONS:', exc.length ? [...new Set(exc)].slice(0, 8).join('\n  ') : 'none');
  ws.close(); proc.kill(); process.exit(0);
};
main().catch(e => { console.error('FATAL', e.message); try { proc.kill(); } catch {} process.exit(1); });
