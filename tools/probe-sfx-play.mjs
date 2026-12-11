// 引擎用 document.createElement("audio") 播放音效（不挂 DOM）。
// 在点击"开始游戏"之前用 Runtime.evaluate 安装钩子，就能抓到 playEffect 的实例。
import { spawn } from 'node:child_process';
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9270 + Math.floor(Math.random() * 9);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const START = `${ROOT}/game/scene/start.txt`;
const BAK = `${ROOT}/_toolchain/_start.alarm.bak`;
writeFileSync(START, [
  'setVar:unit=100;', 'setVar:ammo=60;', 'setVar:fort=55;', 'setVar:morale=58;',
  'setVar:evac=10;', 'setVar:retreat=30;', 'setVar:intl=35;', 'setVar:pressure=10;',
  'setVar:score=0;', 'setVar:ctrl=32;', 'setVar:boats=0;', 'setVar:tangshan=1;',
  'changeScene:turn/day09.txt;', '',
].join('\n'), 'utf8');

const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now()], { stdio: 'ignore' });

let ws, id = 0; const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result ? r.result.value : undefined; };
const tap = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};

let ok = false;
try {
  for (let i = 0; i < 120; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
      const pg = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); ok = true; break; }
    } catch { }
    await sleep(250);
  }
  if (!ok) throw new Error('no target');
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  };
  await send('Runtime.enable');
  await sleep(4200);

  const HOOK = `(() => {
    window.__M = [];
    const oc = Document.prototype.createElement;
    Document.prototype.createElement = function (tag) {
      const el = oc.apply(this, arguments);
      if (String(tag).toLowerCase() === 'audio') {
        const rec = { src: '(none)', played: false, vol: null, dur: null, err: null };
        window.__M.push(rec);
        try {
          const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
          Object.defineProperty(el, 'src', { configurable: true,
            get() { return d.get.call(el); },
            set(v) { rec.src = String(v).split('/').pop(); d.set.call(el, v); } });
        } catch (e) { rec.err = String(e).slice(0, 60); }
        el.addEventListener('loadedmetadata', () => { rec.dur = +(+el.duration).toFixed(2); });
        el.addEventListener('error', () => { rec.err = 'media-error'; });
        const op = el.play;
        el.play = function () { rec.played = true; rec.vol = +(+el.volume).toFixed(3); return op.apply(el, arguments); };
      }
      return el;
    };
    return 'hooked';
  })()`;
  console.log('HOOK ' + await ev(HOOK));

  await tap(800, 450);
  await sleep(1700);
  await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!/text/.test(e.className));if(b[0])b[0].click();return b.length})()`);
  await sleep(3200);
  for (let i = 0; i < 3; i++) { await tap(800, 700); await sleep(1200); }

  console.log('AUDIO ' + await ev(`JSON.stringify((window.__M||[]).map(r=>({s:r.src,p:r.played,v:r.vol,d:r.dur,e:r.err})))`));
  console.log('TEXT ' + await ev(`(()=>{const b=[...document.querySelectorAll('[class*="_TextBox_main_"]')].filter(e=>e.offsetWidth>0);const t=b.length?b[b.length-1].innerText:'';return t.replace(/\\s+/g,' ').slice(0,60)})()`));
} finally {
  try { proc.kill(); } catch { }
  copyFileSync(BAK, START);
  console.log('start.txt restored');
}
