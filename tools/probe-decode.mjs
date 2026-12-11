// 直接验证浏览器能否解码并播放新的音效（不依赖推进到具体章节）
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'D:/金陵1937：最后八天';
const P = 9990 + Math.floor(Math.random() * 9);
const DIR = `${ROOT}/_shots/tp${P}`;
mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=' + P, '--user-data-dir=' + DIR,
  '--window-size=1280,720', '--no-first-run', '--no-default-browser-check',
  'http://127.0.0.1:5273/?v=' + Date.now()], { stdio: 'ignore' });

let ws, id = 0;
const pend = new Map();
const send = (m, p = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method: m, params: p }));
});
const ev = async (expr, awaitP = false) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: awaitP });
  if (r.exceptionDetails) return { err: r.exceptionDetails.text };
  return r.result ? r.result.value : undefined;
};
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
if (!ws) { proc.kill(); process.exit(1); }
await sleep(2600);

const files = ['sfx-alarm.mp3', 'sfx-blast.mp3', 'sfx-telegraph.mp3', 'sfx-crowd.mp3', 'sfx-bell.mp3'];
const js = `(async()=>{
  const out=[];
  for (const f of ${JSON.stringify(files)}) {
    const r = await new Promise(res=>{
      const a=new Audio('/game/vocal/'+f);
      a.preload='metadata';
      const done=(o)=>{ if(!o.__d){o.__d=1; res(o); } };
      a.onloadedmetadata=()=>done({f, ok:true, dur:+a.duration.toFixed(2)});
      a.onerror=()=>done({f, ok:false, err:a.error?a.error.code:'?'});
      setTimeout(()=>done({f, ok:'timeout'}), 6000);
    });
    out.push(r);
  }
  return out;
})()`;
console.log(JSON.stringify(await ev(js, true), null, 1));
proc.kill();
process.exit(0);
