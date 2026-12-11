// 场景直拍：node tools/shot-scene.mjs <tag> <等待ms> [点击次数]
// 用于单独验证某个场景的渲染（入口被临时替换成测试场景时）
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'SCN';
const wait = Number(process.argv[3] || 6000);
const clicks = Number(process.argv[4] || 0);
const P = 9521 + Math.floor(Math.random() * 40);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now(),
], { stdio: 'ignore' });

let ws, id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});

for (let i = 0; i < 100; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
    const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pg) {
      ws = new WebSocket(pg.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pend.has(m.id)) {
          const { res, rej } = pend.get(m.id); pend.delete(m.id);
          m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        }
      };
      break;
    }
  } catch {}
  await sleep(300);
}
if (!ws) { proc.kill(); process.exit(1); }

const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

await send('Page.enable');
await sleep(wait);

// ① 先点掉 splash（整屏可点）
await tap(800, 450);
await sleep(1800);

// ② 点「开始游戏」（标题页按钮）
await send('Runtime.evaluate', {
  expression: `(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0]; if(b) b.click(); return !!b;})()`,
  returnByValue: true,
});
await sleep(2400);
for (let i = 0; i < clicks; i++) {
  await tap(800, 700);
  await sleep(1200);
}
await sleep(1500);

const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`${ROOT}/_shots/${tag}.png`, Buffer.from(shot.data, 'base64'));
const info = await send('Runtime.evaluate', {
  expression: `(()=>{
    const b=[...document.querySelectorAll('[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();
    const ic=document.getElementById('introContainer');
    return JSON.stringify({
      box: b?b.innerText.slice(0,160):null,
      intro: ic?{txt:ic.innerText.slice(0,220), disp:getComputedStyle(ic).display, op:getComputedStyle(ic).opacity, cls:ic.className}:null,
    });
  })()`,
  returnByValue: true,
});
console.log('shot ->', `${tag}.png`);
console.log('info ->', info.result && info.result.value);
ws.close();
proc.kill();
await sleep(400);
process.exit(0);
