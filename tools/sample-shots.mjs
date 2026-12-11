// 按固定步数间隔截图，采样整局观感
// node tools/sample-shots.mjs <tag> <最大秒数> <每N步截图> [间隔ms]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const tag = process.argv[2] || 'S';
const maxSec = Number(process.argv[3] || 300);
const everyN = Number(process.argv[4] || 12);
const gap = Number(process.argv[5] || 900);
const P = 9481 + (Number(process.env.PORT_OFF || 0));
const URL = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const DIR = `${ROOT}/_shots/sp${P}`;
mkdirSync(DIR, { recursive: true });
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
          m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        }
      };
      break;
    }
  } catch {}
  await sleep(300);
}

await send('Page.enable');
await send('Runtime.enable');
await sleep(3800);

const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(25);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(35);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${ROOT}/_shots/${name}.png`, Buffer.from(r.data, 'base64'));
};

const clickText = async (label) => {
  const r = await send('Runtime.evaluate', {
    expression: `(() => {
      const want = ${JSON.stringify(label)};
      const els = [...document.querySelectorAll('div,button,span,a,li')].filter(e =>
        e.offsetParent !== null && (e.innerText||'').trim()
        && (e.innerText||'').trim().length < 40 && (e.innerText||'').trim() === want);
      if (!els.length) return false;
      els.sort((a,b) => a.children.length - b.children.length);
      els[0].click();
      return true;
    })()`, returnByValue: true,
  });
  return r.result.value;
};

await tap(800, 450);
await sleep(2600);
for (let k = 0; k < 8; k++) {
  const langOpen = await send('Runtime.evaluate', {
    expression: `(() => /LANGUAGE SELECT/.test(document.body.innerText))()`, returnByValue: true,
  });
  if (langOpen.result.value) {
    await clickText('简体中文');
    await sleep(1600);
    continue;
  }
  break;
}
await clickText('开始游戏');
await sleep(2400);

const t0 = Date.now();
let step = 0, shots = 0;
const choiceLog = [];

while ((Date.now() - t0) / 1000 < maxSec) {
  const probe = await send('Runtime.evaluate', {
    expression: `(() => {
      const vis = (e) => e && e.offsetParent !== null;
      const items = [...document.querySelectorAll('div[class*="_Choose_item_"]')]
        .filter(e => vis(e) && e.innerText && e.innerText.trim());
      if (items.length) {
        return {
          choice: items.map(e => e.innerText.replace(/\\s+/g, ' ').trim().slice(0, 60)),
          rect: items.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width/2), Math.round(r.y + r.height/2)]; })
        };
      }
      return { choice: [] };
    })()`, returnByValue: true,
  });
  const pv = typeof probe.result.value === 'string'
    ? JSON.parse(probe.result.value)
    : probe.result.value;

  if (pv.choice.length > 0) {
    choiceLog.push({ step, first: pv.choice[0] });
    if (shots < 24 && step % 6 === 0) { await shot(`${tag}-c${step}`); shots++; }
    const [x, y] = pv.rect[0];
    await tap(x, y);
    await sleep(gap + 500);
  } else {
    await tap(800, 520);
  }

  step++;
  if (step % everyN === 0 && shots < 24) { await shot(`${tag}-s${step}`); shots++; }
  await sleep(gap);
}

writeFileSync(`${ROOT}/_shots/${tag}-choices.json`, JSON.stringify(choiceLog, null, 2));
console.log(JSON.stringify({ tag, steps: step, shots, choices: choiceLog.length }));

proc.kill();
process.exit(0);
