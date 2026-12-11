// 三路分支的观感截图：node tools/shot-tangshan.mjs
// 进入 day07，按 tangshan=0/1/2 各截一张，压实后放 screenshots/。
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import sharp from '../_toolchain/_s.mjs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const START = `${ROOT}/game/scene/start.txt`;
const BAK = `${ROOT}/_toolchain/_start.tt.bak`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

copyFileSync(START, BAK);

const INIT = `setVar:unit=100;
setVar:ammo=60;
setVar:fort=55;
setVar:morale=58;
setVar:evac=10;
setVar:retreat=30;
setVar:intl=35;
setVar:pressure=10;
setVar:score=0;
setVar:ctrl=32;
setVar:boats=0;
setVar:tangshan=VALUE;
setTextbox:on;
changeBg:hills.jpg -next;
bgm:wall.mp3 -next;
changeScene:turn/day07.txt;
`;

async function shot(value, port, out) {
  writeFileSync(START, INIT.replace('VALUE', String(value)));
  const DIR = `${ROOT}/_shots/ts${port}`;
  mkdirSync(DIR, { recursive: true });
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
    '--remote-debugging-port=' + port, '--user-data-dir=' + DIR,
    '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
    'http://127.0.0.1:5273/?v=' + Date.now(),
  ], { stdio: 'ignore' });

  let ws, id = 0;
  const pend = new Map();
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
  });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return r.result ? r.result.value : undefined;
  };

  for (let i = 0; i < 100; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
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
  if (!ws) { proc.kill(); return false; }

  const tap = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
    await sleep(45);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(60);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };

  await send('Page.enable');
  await sleep(3200);
  await tap(800, 450);
  await sleep(1700);
  await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0];if(b)b.click();return !!b;})()`);
  await sleep(2400);

  // 推进到分支关键句：直到正文里出现“汤山”
  for (let k = 0; k < 9; k++) {
    const t = await ev(`(()=>{
      const box=[...document.querySelectorAll('div[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();
      return box ? (box.innerText||'').replace(/\\s+/g,'') : '';
    })()`);
    const flat = (t || '').replace(/(.)\1\1/g, '$1');
    if (flat.includes('汤山')) break;
    await tap(800, 430);
    await sleep(1500);
  }
  await sleep(3200);

  const s = await send('Page.captureScreenshot', { format: 'png' });
  const png = `${ROOT}/_shots/${out}.png`;
  writeFileSync(png, Buffer.from(s.data, 'base64'));
  await sharp(png).resize(1400).jpeg({ quality: 86 }).toFile(`${ROOT}/screenshots/${out}.jpg`);
  ws.close();
  proc.kill();
  await sleep(400);
  return true;
}

let port = 9930;
for (const [v, name] of [[0, '06-branch-pull'], [2, '07-branch-lost']]) {
  port++;
  await shot(v, port, name);
}

copyFileSync(BAK, START);
console.log('=== 截图完成，start.txt 已恢复 ===');
process.exit(0);
