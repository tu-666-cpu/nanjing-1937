// 找出 splash 覆盖层的类名与消失条件
import { spawn } from "node:child_process";
const PORT = process.argv[2] || "5273";
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9343;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfprobe2`,
  "--window-size=1600,900", "--no-first-run", "--no-default-browser-check",
  "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function conn() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch(`http://127.0.0.1:${DP}/json/list`)).json();
      const p = l.find((t) => t.type === "page");
      if (p) return p.webSocketDebuggerUrl;
    } catch {}
    await sleep(300);
  }
  throw new Error("cdp");
}

const ws = new WebSocket(await conn());
let id = 0;
const pend = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((res) => pend.set(i, res));
};
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { __err: JSON.stringify(r.result.exceptionDetails).slice(0, 300) };
  return r.result?.result?.value;
};

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(4500);

// 谁包含"点击屏幕进入"
console.log("HOLDER:", await ev(`(()=>{
  const hits=[];
  document.querySelectorAll('div').forEach(d=>{
    if((d.innerText||'').includes('点击屏幕进入')){
      const r=d.getBoundingClientRect();
      const cs=getComputedStyle(d);
      hits.push({c:(d.className||'').slice(0,70),z:cs.zIndex,op:cs.opacity,pe:cs.pointerEvents,
        vis:cs.visibility, y:Math.round(r.y), h:Math.round(r.height)});
    }
  });
  return JSON.stringify(hits);
})()`));

// 有没有"点击任意处"事件监听器线索：查 body 上挂的 onClick 标志
console.log("APPKEYS:", await ev(`(()=>{
  const w=window;
  return JSON.stringify(Object.keys(w).filter(k=>/webgal|WebGAL|PIXI|setStage|nextSentence/i.test(k)).slice(0,30));
})()`));

ws.close();
child.kill();
process.exit(0);
