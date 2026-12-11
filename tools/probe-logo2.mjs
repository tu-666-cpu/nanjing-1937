// 查标题页 logo 层的真实尺寸（引擎内置 _Logo_main_ 与自定义 ::before 是否重复）
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.argv[2] || 9541);
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PROF = path.join(ROOT, '_shots', 'logoprof' + PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jget = (p) =>
  new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });

fs.rmSync(PROF, { recursive: true, force: true });
const child = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROF}`,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', 'about:blank']);
let ws;
try {
  let t = null;
  for (let i = 0; i < 60; i++) { try { t = await jget('/json/list'); if (t?.length) break; } catch {} await sleep(250); }
  ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const cmd = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

  await cmd('Page.enable'); await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await cmd('Page.navigate', { url: 'http://127.0.0.1:5273/' });
  await sleep(4000);
  // 点掉 splash
  await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: 800, y: 450, button: 'left', clickCount: 1 });
  await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 800, y: 450, button: 'left', clickCount: 1 });
  await sleep(2600);

  const out = await ev(`(() => {
    const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return { box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
               pos: cs.position, top: cs.top, left: cs.left, width: cs.width, height: cs.height,
               of: cs.objectFit, bg: (cs.backgroundImage||'').slice(0,80), z: cs.zIndex, op: cs.opacity, disp: cs.display }; };
    const logos = [...document.querySelectorAll('div[class*="_Logo_"]')].map((el) => ({ cls: el.className, ...R(el), inner: el.innerHTML.slice(0, 220) }));
    const imgs = [...document.querySelectorAll('img')].map((el) => ({ src: el.getAttribute('src'), ...R(el) }));
    const tm = document.querySelector('div[class*="_Title_main_"]');
    const b = tm ? getComputedStyle(tm, '::before') : null;
    return { vw: innerWidth, vh: innerHeight, logos, imgs,
      before: b ? { w: b.width, h: b.height, top: b.top, bgSize: b.backgroundSize, bg: b.backgroundImage.slice(0, 80) } : null };
  })()`);
  console.log(JSON.stringify(out, null, 1));
} catch (e) { console.error('ERR', e.message); }
finally { try { ws?.close(); } catch {} child.kill(); await sleep(300); fs.rmSync(PROF, { recursive: true, force: true }); }
