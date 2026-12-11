// 诊断：定位标题页按钮并尝试多种点击方式，逐步截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_ = 'http://127.0.0.1:5273/';
const PORT = 9350;
const SHOT = 'D:/金陵1937：最后八天/_shots';
const PROFILE = SHOT + '/prof' + PORT;
mkdirSync(PROFILE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFILE, '--window-size=1600,900',
  '--no-first-run', '--no-default-browser-check', URL_], { stdio: 'ignore' });

let ws, id = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });

(async () => {
  for (let i = 0; i < 80; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
      const pg = l.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } }; break; }
    } catch {}
    await sleep(300);
  }
  await send('Page.enable'); await send('Runtime.enable'); await sleep(3500);

  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); return r.result?.value; };
  const sh = async (n) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(SHOT + '/' + n + '.png', Buffer.from(data, 'base64')); };
  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };

  // 1) 探测语言遮罩
  console.log('lang?', await ev(`/LANGUAGE SELECT/.test(document.body.innerText)`));
  const rects = await ev(`(() => {
    const out = [];
    for (const label of ['简体中文','开始游戏']) {
      for (const e of document.querySelectorAll('div,button,span')) {
        if (e.offsetParent === null) continue;
        const t = (e.innerText||'').trim();
        if (t !== label) continue;
        const r = e.getBoundingClientRect();
        out.push({ label, tag: e.tagName, cls: (e.className||'').toString().slice(0,40), x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2), w: Math.round(r.width), h: Math.round(r.height), kids: e.children.length });
      }
    }
    return out;
  })()`);
  console.log(JSON.stringify(rects, null, 1));

  // 2) 点语言
  const zh = rects.find(r => r.label === '简体中文');
  if (zh) { await click(zh.x, zh.y); await sleep(2000); }
  console.log('lang after?', await ev(`/LANGUAGE SELECT/.test(document.body.innerText)`));
  await sh('d1-after-lang');

  // 3) 点开始游戏（坐标）
  const sg = rects.find(r => r.label === '开始游戏');
  console.log('start rect', JSON.stringify(sg));
  if (sg) { await click(sg.x, sg.y); await sleep(2500); }
  console.log('still title?', await ev(`/开始游戏/.test(document.body.innerText)`));
  await sh('d2-after-start');

  // 4) 若还在标题，用 el.click()
  if (await ev(`/开始游戏/.test(document.body.innerText)`)) {
    console.log('dispatch el.click', await ev(`(() => { const e=[...document.querySelectorAll('div,button,span')].find(x=>x.offsetParent!==null&&(x.innerText||'').trim()==='开始游戏'); if(!e) return 'no-el'; e.click(); return 'clicked'; })()`));
    await sleep(2500);
    console.log('still title2?', await ev(`/开始游戏/.test(document.body.innerText)`));
    await sh('d3-after-elclick');
  }
  proc.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e.message); proc.kill(); process.exit(1); });
