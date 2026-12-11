// 复现「点击 splash 后出现的巨字浅色画面」
// 用法: node tools/probe-boot.mjs <tag> [端口]
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'BOOT';
const PORT = Number(process.argv[3] || 9531);
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROF = path.join(ROOT, '_shots', 'bootprof' + PORT);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jget = (p) =>
  new Promise((res, rej) => {
    http
      .get({ host: '127.0.0.1', port: PORT, path: p }, (r) => {
        let d = '';
        r.on('data', (c) => (d += c));
        r.on('end', () => {
          try {
            res(JSON.parse(d));
          } catch (e) {
            rej(new Error('bad json: ' + d.slice(0, 200)));
          }
        });
      })
      .on('error', rej);
  });

fs.rmSync(PROF, { recursive: true, force: true });
const child = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROF}`,
  '--window-size=1600,900',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-features=Translate',
  'about:blank',
]);
child.on('error', (e) => console.error('spawn', e.message));

let ws = null;
try {
  let targets = null;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await jget('/json/list');
      if (targets?.length) break;
    } catch {}
    await sleep(250);
  }
  if (!targets) throw new Error('no devtools');
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  };
  const cmd = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params }));
    });

  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cmd('Page.navigate', { url: 'http://127.0.0.1:5273/' });
  await sleep(4200);

  const evaluate = async (expr) => {
    const r = await cmd('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return r.result?.result?.value;
  };

  const shot = async (name) => {
    const r = await cmd('Page.captureScreenshot', { format: 'png' });
    const b = Buffer.from(r.result.data, 'base64');
    fs.writeFileSync(path.join(ROOT, '_shots', `${TAG}-${name}.png`), b);
    console.log('shot', name, b.length);
  };

  const dump = async (name) => {
    const info = await evaluate(`(() => {
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
      const titleMain = document.querySelector('div[class*="_Title_main_"]');
      const before = titleMain ? getComputedStyle(titleMain, '::before') : null;
      const top = document.elementFromPoint(800, 450);
      return {
        stage: rect(document.querySelector('div[class*="_MainStage_"]')),
        titleMain: rect(titleMain),
        titleMainCls: titleMain ? titleMain.className : null,
        before: before ? { w: before.width, h: before.height, bg: before.backgroundImage.slice(0, 90), size: before.backgroundSize, pos: before.backgroundPosition, top: before.top } : null,
        topEl: top ? (top.className || top.tagName) : null,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        root: rect(document.querySelector('#root')),
        zoom: getComputedStyle(document.documentElement).zoom,
        dpr: window.devicePixelRatio,
        vw: innerWidth, vh: innerHeight,
        titleEnterDisp: (() => { const e = document.querySelector('.html-body__title-enter'); return e ? getComputedStyle(e).display + '/' + getComputedStyle(e).opacity : null; })(),
      };
    })()`);
    console.log(name, JSON.stringify(info));
  };

  await dump('pre');
  await shot('pre');

  // 点击 splash
  await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800, y: 450 });
  await cmd('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: 800,
    y: 450,
    button: 'left',
    clickCount: 1,
  });
  await cmd('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: 800,
    y: 450,
    button: 'left',
    clickCount: 1,
  });

  for (const [ms, name] of [
    [120, 'a'],
    [300, 'b'],
    [700, 'c'],
    [1400, 'd'],
    [2600, 'e'],
  ]) {
    await sleep(ms);
    await dump(name);
    await shot(name);
  }
} catch (e) {
  console.error('ERR', e.message);
} finally {
  try {
    ws?.close();
  } catch {}
  child.kill();
  await sleep(400);
  fs.rmSync(PROF, { recursive: true, force: true });
  console.log('=== done ===');
}
