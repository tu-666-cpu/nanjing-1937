// 验证汤山三路分支：node tools/probe-tangshan.mjs
// 对 tangshan=0/1/2 各跑一次，从 day07 开场抓前若干句文本，确认走对分支。
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, readFileSync, copyFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const START = `${ROOT}/game/scene/start.txt`;
const BAK = `${ROOT}/_toolchain/_start.tt.bak`;
const LOG = `${ROOT}/_shots/tangshan-log.txt`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

writeFileSync(LOG, '');
const log = (s) => { appendFileSync(LOG, s + '\n'); console.log(s); };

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
changeBg:wall.jpg -next;
changeScene:turn/day07.txt;
`;

async function run(value, port) {
  writeFileSync(START, INIT.replace('VALUE', String(value)));
  const DIR = `${ROOT}/_shots/tt${port}`;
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
  if (!ws) { proc.kill(); return []; }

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

  const lines = [];
  for (let i = 0; i < 26; i++) {
    const t = await ev(`(()=>{
      const els=[...document.querySelectorAll('div[class*="_TextBox_textElement_"]')];
      const box=[...document.querySelectorAll('div[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();
      return box ? (box.innerText||'').replace(/\\n/g,' ').trim() : (els.length?els[els.length-1].innerText:'');
    })()`);
    if (t && lines[lines.length - 1] !== t) lines.push(t);
    await tap(800, 430);
    await sleep(620);
  }
  ws.close();
  proc.kill();
  await sleep(400);
  return lines;
}

const out = {};
let port = 9860;
for (const v of [0, 1, 2]) {
  port++;
  const lines = await run(v, port);
  out[v] = lines;
  log(`\n===== tangshan=${v} =====`);
  lines.slice(0, 12).forEach((l) => log('  ' + l.slice(0, 90)));
}

copyFileSync(BAK, START);
log('\n=== start.txt 已恢复 ===');
writeFileSync(`${ROOT}/_shots/tangshan.json`, JSON.stringify(out, null, 2));
process.exit(0);
