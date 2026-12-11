// 验证游戏内 BGM 能加载并播放：进标题页后检查 audio 元素与当前播放列表
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.CDP_PORT || 9871);
const URL_ = process.env.GAME_URL || 'http://127.0.0.1:5273/';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROFILE = `D:/金陵1937：最后八天/_shots/bgmprof${PORT}`;

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFILE,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required', URL_,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws, id = 0;
const pending = new Map();
function send(method, params = {}) {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((res, rej) => {
    pending.set(i, { res, rej });
    setTimeout(() => { if (pending.has(i)) { pending.delete(i); rej(new Error('timeout ' + method)); } }, 25000);
  });
}
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  return r.result?.value;
};
const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

const AUDIO = `(() => {
  const as = [...document.querySelectorAll('audio')];
  return as.map(a => ({ src: (a.currentSrc||a.src||'').split('/').pop(), p: a.paused,
    t: +a.currentTime.toFixed(2), loop: a.loop, e: a.error ? a.error.code : 0 }));
})()`;

const log = [];
try {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        break;
      }
    } catch {}
    await sleep(350);
  }
  if (!ws) throw new Error('no cdp page');
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(4200);

  log.push('S0 ' + JSON.stringify(await ev(AUDIO)));
  await tap(800, 450);
  await sleep(2800);
  log.push('S1-title ' + JSON.stringify(await ev(AUDIO)));
  // 标题页按钮用 el.click()（合成鼠标事件在标题页无效）
  log.push('CLICK ' + JSON.stringify(await ev(`(() => {
    const bs=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!/text/.test(e.className));
    if(!bs.length) return 'none';
    bs[0].click(); return bs[0].textContent.trim();
  })()`)));
  await sleep(3200);
  log.push('S2-start ' + JSON.stringify(await ev(AUDIO)));
  // 若仍有语言选择页，点简体中文
  await ev(`(() => { const b=[...document.querySelectorAll('div[class*="_langSelectButton_"]')];
    const t=b.find(e=>e.textContent.includes('简体中文')||e.textContent.includes('简')); if(t) t.click(); return b.length; })()`);
  await sleep(1200);
  for (let k = 3; k <= 8; k++) {
    await tap(800, 700);
    await sleep(1900);
    log.push('S' + k + ' ' + JSON.stringify(await ev(AUDIO)));
  }
  log.push('TEXT ' + JSON.stringify(await ev(`(() => { const b=document.querySelector('[class*="_TextBox_main_"]'); return b ? b.textContent.slice(0,50) : ''; })()`)));
} catch (e) {
  log.push('ERR ' + e.message);
} finally {
  fs.writeFileSync('_shots/bgmcheck.txt', log.join('\n'));
  console.log(log.join('\n'));
  try {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`_shots/bgm-${PORT}.png`, Buffer.from(shot.data, 'base64'));
  } catch {}
  try { ws?.close(); } catch {}
  proc.kill();
  await sleep(600);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch {}
}
