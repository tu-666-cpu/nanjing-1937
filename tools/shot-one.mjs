// 抓当前状态的一张截图：node tools/shot-one.mjs <输出文件名> [等待秒] [步进次数]
// 先跑 node tools/serve.mjs . 5273
// 用 DOM 点击（不猜像素坐标），和 autoplay2 同一套办法。
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = process.argv[2] || 'shot';
const WAIT = Number(process.argv[3] || 7);
const STEPS = Number(process.argv[4] || 0);
const OPEN = process.env.OPEN || '开始游戏';
const URL = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const P = Number(process.env.CDP_PORT || 9455);
const DIR = `${process.cwd()}/_shots/one${P}`;
mkdirSync(DIR, { recursive: true });
mkdirSync('screenshots', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  URL + '?v=' + Date.now(),
], { stdio: 'ignore' });

let ws, id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});

for (let i = 0; i < 90; i++) {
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
          m.error ? rej(new Error(m.error.message)) : res(m.result);
        }
      };
      break;
    }
  } catch {}
  await sleep(300);
}
if (!ws) { console.error('CDP connect failed'); process.exit(1); }

await send('Page.enable');
await send('Runtime.enable');
await sleep(3200);

const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return null;
  return r.result?.value;
};

const pressText = async (label) => evaluate(
  "(() => { const want = " + JSON.stringify(label) + ";"
  + " const els = [...document.querySelectorAll('div,button,span,a,li')]"
  + "  .filter(e => e.offsetParent !== null && (e.innerText||'').trim() === want);"
  + " if (!els.length) return null;"
  + " els.sort((a,b) => a.children.length - b.children.length);"
  + " els[0].click(); return true; })()",
);

const PROBE = `(() => {
  const vis = (e) => e && e.offsetParent !== null;
  const opts = [...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(e => vis(e));
  const boxEls = [...document.querySelectorAll('div[class*="_TextBox_textElement_"]')];
  const box = boxEls.length ? boxEls[boxEls.length - 1] : null;
  const r = box ? box.getBoundingClientRect() : null;
  return {
    opts: opts.filter(e => e.innerText).map(e => e.innerText.trim().slice(0, 40)),
    text: box ? (box.innerText || '').trim().slice(0, 120) : '',
    title: /开始游戏/.test(document.body.innerText) && /继续游戏/.test(document.body.innerText),
    end: /重新走一遍这八天/.test(document.body.innerText),
  };
})()`;

const bodyClick = async () => {
  const { w, h } = await evaluate('JSON.stringify({w:innerWidth,h:innerHeight})').then(JSON.parse);
  const x = Math.round(w / 2), y = Math.round(h * 0.82);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(25);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

// 语言选择 / 标题页
for (let k = 0; k < 10; k++) {
  if (await evaluate('/LANGUAGE SELECT/.test(document.body.innerText)')) {
    await pressText('简体中文'); await sleep(1800); continue;
  }
  const st = await evaluate(PROBE);
  if (st && st.title) { await pressText(OPEN); await sleep(2500); break; }
  await sleep(700);
}

await sleep(WAIT * 1000);
for (let s = 0; s < STEPS; s++) {
  if (await evaluate('/重新走一遍这八天/.test(document.body.innerText)')) break;
  if (process.env.STOP_ON_CHOICE) {
    const cur = await evaluate(PROBE);
    if (cur && cur.opts.length) break;
  }
  await bodyClick();
  await sleep(800);
}
await sleep(600);

const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`screenshots/${OUT}.png`, Buffer.from(r.data, 'base64'));
const st = await evaluate(PROBE);
console.log('saved screenshots/' + OUT + '.png');
console.log('state: ' + JSON.stringify(st));

try { ws.close(); } catch {}
proc.kill();
process.exit(0);
