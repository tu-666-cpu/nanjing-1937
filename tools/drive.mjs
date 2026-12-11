// 无依赖 CDP 驱动：启 Edge headless → 点击推进 → 截图
// 用法: node tools/drive.mjs <步骤名> <点击次数> [选项序号]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const PORT = 9333;
const PROFILE = 'D:/金陵1937：最后八天/_shots/profile';
mkdirSync(PROFILE, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  URL_,
], { stdio: 'ignore' });

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const mid = ++id;
  pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params }));
});

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.id && pending.has(m.id)) {
            const { res, rej } = pending.get(m.id);
            pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
          }
        };
        return;
      }
    } catch { /* not up yet */ }
    await sleep(300);
  }
  throw new Error('CDP connect failed');
}

const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r.result?.value;
};

const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const p = `D:/金陵1937：最后八天/_shots/${name}.png`;
  writeFileSync(p, Buffer.from(data, 'base64'));
  console.log('shot ->', p);
};

const click = async (x = 800, y = 620) => {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
  await sleep(160);
};

(async () => {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(2500);

  const step = process.argv[2] || 'play';
  const clicks = Number(process.argv[3] || 0);
  const pickIdx = process.argv[4] ? Number(process.argv[4]) : -1;

  await click(800, 400);
  await sleep(900);
  await click(800, 400);
  await sleep(1200);
  await shot(`${step}-00-title`);

  for (let i = 0; i < clicks; i++) {
    await click();
    await sleep(450);
    if ((i + 1) % 5 === 0) await shot(`${step}-${String(i + 1).padStart(2, '0')}`);
  }
  await shot(`${step}-final`);
  const state = await evaluate(`JSON.stringify({
    txt: document.querySelector('.text')?.innerText?.slice(0,120) || '',
    choosing: !!document.querySelector('.choose-container, .choose-item'),
    opts: [...document.querySelectorAll('.choose-item')].map(e=>e.innerText.trim())
  })`);
  console.log('STATE', state);
  proc.kill();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); proc.kill(); process.exit(1); });
