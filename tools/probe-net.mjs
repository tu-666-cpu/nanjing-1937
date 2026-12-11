// 用 Network 域抓取实际请求，确认音效文件是否被 fetch 以及状态码
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9950 + Math.floor(Math.random() * 9);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now()], { stdio: 'ignore' });

let ws, id = 0; const pend = new Map();
const reqs = [];
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true }); return r.result ? r.result.value : undefined; };
for (let i = 0; i < 100; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
    const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pg) {
      ws = new WebSocket(pg.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); return; }
        if (m.method === 'Network.responseReceived') {
          const u = m.params.response.url;
          if (/\.(mp3|wav|ogg)/.test(u)) reqs.push({ url: u.split('/').pop(), status: m.params.response.status, type: m.params.type });
        }
        if (m.method === 'Network.loadingFailed') reqs.push({ url: m.params.requestId, failed: m.params.errorText });
        if (m.method === 'Runtime.consoleAPICalled') {
          const t = (m.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
          if (/mp3|wav|error|Error|audio/i.test(t)) reqs.push({ console: t.slice(0, 160) });
        }
      };
      break;
    }
  } catch {}
  await sleep(300);
}
const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};
await send('Page.enable'); await send('Network.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(3200);
await tap(800, 450); await sleep(1700);
await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
await sleep(7000);
console.log('音频相关网络/控制台事件：');
for (const r of reqs) console.log('  ' + JSON.stringify(r));
proc.kill();
process.exit(0);
