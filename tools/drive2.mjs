// 无依赖 CDP 驱动：按脚本点击并截图
// 用法: node tools/drive2.mjs <步骤名> <动作...>
//   动作: w:毫秒 等待 | c:x,y 点击 | s:名字 截图 | p:次数:间隔:每N次截图:tag 批量点击
//          e:表达式 求值打印 | k:名字 滚动? 不需要
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const PORT = 9334;
const PROFILE = 'D:/金陵1937：最后八天/_shots/profile2';
const SHOT_DIR = 'D:/金陵1937：最后八天/_shots';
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
  for (let i = 0; i < 60; i++) {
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
    } catch { /* retry */ }
    await sleep(300);
  }
  throw new Error('CDP connect failed');
}

const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r.result?.value;
};

const click = async (x, y) => {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
  }
  await sleep(120);
};

async function shot(name, tag) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const p = `${SHOT_DIR}/${name}-${tag}.png`;
  writeFileSync(p, Buffer.from(data, 'base64'));
  console.log('shot', p);
}

(async () => {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(2600);

  const name = process.argv[2] || 'run';
  const actions = process.argv.slice(3);
  for (const a of actions) {
    const kind = a[0];
    const arg = a.slice(2);
    if (kind === 'w') await sleep(Number(arg));
    else if (kind === 'c') { const [x, y] = arg.split(',').map(Number); await click(x, y); }
    else if (kind === 's') await shot(name, arg);
    else if (kind === 'e') console.log('EVAL =>', JSON.stringify(await evaluate(arg)));
    else if (kind === 'p') {
      const [n, gap, every, tag] = arg.split(':');
      for (let i = 0; i < Number(n); i++) {
        await click(800, 700);
        await sleep(Number(gap || 600));
        if (Number(every) && (i + 1) % Number(every) === 0) {
          await shot(name, `${tag || 'p'}${String(i + 1).padStart(2, '0')}`);
        }
      }
    }
  }
  proc.kill();
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); proc.kill(); process.exit(1); });
