// 结局路由实机验证：临时替换 start.txt 为「设变量 + 跳 route」，逐结局验证。
// 用法：node tools/probe-endings.mjs
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const START = `${ROOT}/game/scene/start.txt`;
const BACKUP = readFileSync(START, 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 每个结局一套「强制变量」，务必只命中一个结局
const CASES = [
  { name: 'early',  vars: { pressure:100, score:0, evac:0, retreat:0, morale:50, intl:30, fort:50, boats:0 } },
  { name: 'exodus', vars: { boats:5, pressure:50, score:0, evac:0, retreat:0, morale:50, intl:30, fort:50 } },
  { name: 'stand',  vars: { fort:120, pressure:50, score:0, evac:0, retreat:0, morale:50, intl:30, boats:0 } },
  { name: 'best',   vars: { score:60, evac:50, retreat:60, pressure:10, morale:50, intl:60, fort:50, boats:0 } },
  { name: 'good',   vars: { score:40, evac:40, retreat:50, pressure:10, morale:50, intl:30, fort:50, boats:0 } },
  { name: 'base',   vars: { score:0, evac:20, retreat:30, pressure:30, morale:50, intl:30, fort:50, boats:0 } },
];

const tmpStart = (vars) => `; 临时：结局验证入口
${Object.entries(vars).map(([k, v]) => `setVar:${k}=${v};`).join('\n')}
changeScene:ending/route.txt;
`;

async function runOne(c) {
  writeFileSync(START, tmpStart(c.vars));
  const P = 9550 + Math.floor(Math.random() * 30);
  const DIR = `${ROOT}/_shots/tpe${P}`;
  mkdirSync(DIR, { recursive: true });
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
    '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
    '--window-size=1600,900', '--no-first-run', '--no-default-browser-check',
    'http://127.0.0.1:5273/?v=' + Date.now(),
  ], { stdio: 'ignore' });

  let ws, id = 0;
  const pend = new Map();
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
  });
  for (let i = 0; i < 100; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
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
  if (!ws) { proc.kill(); return { name: c.name, err: 'no-ws' }; }

  const tap = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
    await sleep(40);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(60);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };

  await send('Page.enable');
  await sleep(3200);
  await tap(800, 450);        // splash
  await sleep(1600);
  await send('Runtime.evaluate', {
    expression: `(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].filter(e=>!e.className.includes('text'))[0]; if(b) b.click(); return !!b;})()`,
    returnByValue: true,
  });
  await sleep(3200);

  const info = await send('Runtime.evaluate', {
    expression: `(()=>{
      const box=[...document.querySelectorAll('[class*="_TextBox_main_"]')].filter(e=>e.offsetParent).pop();
      const bg=document.querySelector('[class*="_Background_"],[class*="background"]');
      return JSON.stringify({ box: box?box.innerText.slice(0,120):null, bg: document.body.innerHTML.slice(0,200) });
    })()`,
    returnByValue: true,
  });
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${ROOT}/_shots/end-${c.name}.png`, Buffer.from(shot.data, 'base64'));
  console.log(`[${c.name}]`, info.result && info.result.value);
  ws.close();
  proc.kill();
  await sleep(400);
  return { name: c.name, ok: true };
}

(async () => {
  for (const c of CASES) {
    try { await runOne(c); } catch (e) { console.log(`[${c.name}] ERR`, e.message); }
  }
  writeFileSync(START, BACKUP);   // 恢复
  console.log('start.txt 已恢复');
  process.exit(0);
})();
