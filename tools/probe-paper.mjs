// 验证 day06 报纸三路：node tools/probe-paper.mjs
// 进入 day06，点第 2 个选项（写成“击退敌军”），抓该分支的报纸段落。
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, copyFileSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const START = `${ROOT}/game/scene/start.txt`;
const BAK = `${ROOT}/_toolchain/_start.tt.bak`;
const LOG = `${ROOT}/_shots/paper-log.txt`;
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
changeScene:turn/day06.txt;
`;

async function run(value, port) {
  writeFileSync(START, INIT.replace('VALUE', String(value)));
  const DIR = `${ROOT}/_shots/pp${port}`;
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
  const read = async () => ev(`(()=>{
    const box=[...document.querySelectorAll('div[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();
    return box ? (box.innerText||'').replace(/\\n/g,' ').trim() : '';
  })()`);

  let picked = false;
  for (let i = 0; i < 16; i++) {
    const items = await ev(`(()=>{
      const o=[...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(e=>e.offsetParent&&e.innerText.trim());
      return JSON.stringify(o.map(e=>{const r=e.getBoundingClientRect();return {t:e.innerText.trim().slice(0,18),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}));
    })()`);
    const raw = JSON.parse(items || '[]');
    const seen = new Set();
    const opts = raw.filter((o) => (seen.has(o.t) ? false : (seen.add(o.t), true)));
    if (opts.length >= 2 && !picked) {
      log(`  选项: ${opts.map(o=>o.t).join(' | ')}`);
      await tap(opts[1].x, opts[1].y);
      picked = true;
      await sleep(1000);
      continue;
    }
    const t = await read();
    const clean = t ? t.replace(/(.)\1\1/g, '$1') : '';
    if (clean && lines[lines.length - 1] !== clean) lines.push(clean);
    await tap(800, 430);
    await sleep(720);
  }
  ws.close();
  proc.kill();
  await sleep(400);
  return lines;
}

let port = 9900;
for (const v of [2, 0]) {
  port++;
  const lines = await run(v, port);
  log(`\n===== day06 tangshan=${v} =====`);
  lines.slice(-8).forEach((l) => log('  ' + l.slice(0, 80)));
}

copyFileSync(BAK, START);
log('\n=== start.txt 已恢复 ===');
process.exit(0);
