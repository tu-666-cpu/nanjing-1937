// 多分辨率适配测试 v2：用 JS 精确点击标题按钮，截图对白/决策/面板
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const OUT = 'D:/金陵1937：最后八天/_shots/res';
fs.mkdirSync(OUT, { recursive: true });

const SIZES = [
  ['720p', 1280, 720, 9631],
  ['900p', 1600, 900, 9632],
  ['1080p', 1920, 1080, 9633],
  ['1366', 1366, 768, 9634],
  ['1440p', 2560, 1440, 9635],
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function waitCDP(port) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch {}
    await sleep(300);
  }
  return null;
}

function makeSession(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res } = pending.get(m.id);
      pending.delete(m.id);
      res(m.result || m.error);
    }
  };
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (method, params = {}) => new Promise(res => {
    const mid = ++id;
    pending.set(mid, { res });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { ready, send, close: () => ws.close() };
}

for (const [tag, w, h, port] of SIZES) {
  const prof = `D:/金陵1937：最后八天/_shots/profres${port}`;
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
    `--remote-debugging-port=${port}`, '--user-data-dir=' + prof,
    '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', URL_,
  ], { stdio: 'ignore' });

  const page = await waitCDP(port);
  if (!page) { console.log(tag, 'CDP-FAIL'); proc.kill(); continue; }

  const s = makeSession(page.webSocketDebuggerUrl);
  await s.ready;
  await s.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await s.send('Page.enable');

  const evalJs = async (expr) => {
    const r = await s.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r?.result?.value;
  };
  const shot = async (name) => {
    const r = await s.send('Page.captureScreenshot', { format: 'png' });
    if (r.data) fs.writeFileSync(`${OUT}/${tag}-${name}.png`, Buffer.from(r.data, 'base64'));
  };
  const tap = async (x, y) => {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0 });
      await sleep(70);
    }
  };

  await sleep(2800);
  await shot('splash');

  await tap(Math.floor(w / 2), Math.floor(h / 2));   // 点掉 splash 落地页
  await sleep(2400);
  await shot('title');

  // 用 JS 点「开始游戏」
  const clicked = await evalJs(`(() => {
    const btns = [...document.querySelectorAll('div[class*="_Title_button_"]')]
      .filter(e => e.className.includes('_Title_button_') && !e.className.includes('text'));
    if (!btns.length) return 'NO-BTN';
    btns[0].click();
    return 'OK ' + btns.length;
  })()`);
  await sleep(3000);
  await shot('intro');

  // 推进对白至决策卡（用点击屏幕下三分之一）
  for (let i = 0; i < 22; i++) {
    await tap(Math.floor(w / 2), Math.floor(h * 0.82));
    await sleep(900);
    const hasChoices = await evalJs(`!!document.querySelector('div[class*="_Choose_"] button')`);
    if (hasChoices && i > 4) { await sleep(900); await shot('card'); break; }
    if (i === 6) await shot('dialogue');
  }

  // 记录是否溢出
  const diag = await evalJs(`(() => {
    const box = [...document.querySelectorAll('div[class*="_TextBox_main_"]')]
      .filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 10)
      .pop();
    const r = box ? box.getBoundingClientRect() : null;
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      boxRect: r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null,
      scrollH: box ? box.scrollHeight : null,
      clientH: box ? box.clientHeight : null,
      overflow: box ? box.scrollHeight > box.clientHeight + 2 : null,
      docScroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    });
  })()`);

  console.log(tag, clicked, diag);
  s.close();
  proc.kill();
  await sleep(400);
}
console.log('done');
