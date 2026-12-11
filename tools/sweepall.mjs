// 全八天扫图：沿「第一个选项」路径走到底，背景一变就存一帧
// 用法: node tools/sweepall.mjs [port] [maxClicks]
import { spawn } from "node:child_process";
import fs from "node:fs";

const PORT = process.argv[2] || "5273";
const MAXC = Number(process.argv[3] || 400);
const ROOT = process.cwd();
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9377;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfall`,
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
  if (r.result?.exceptionDetails) return null;
  return r.result?.result?.value;
};
const click = async (x, y) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await sleep(30);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
};
const enter = async () => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
};
const centerOf = async (sel, text) => {
  const r = await ev(`(()=>{const b=[...document.querySelectorAll('${sel}')].find(x=>(x.textContent||'').includes('${text}'));if(!b)return null;const r=b.getBoundingClientRect();if(r.width<2)return null;return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
  return r ? JSON.parse(r) : null;
};
const shot = async (name) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(`${ROOT}/_shots/${name}.png`, Buffer.from(r.result.data, "base64"));
};
// 当前背景图名（从 bg 层 inline style 或 PIXI 里读 url）
const curBg = () => ev(`(()=>{const d=[...document.querySelectorAll('div')].map(x=>x.style&&x.style.backgroundImage||'').filter(s=>s&&s.includes('background/'));return (d[0]||'').replace(/.*background\\//,'').replace(/["')].*/,'')})()`);
const curMeta = () => ev(`(()=>{const tb=document.querySelector('div[class*="_TextBox_main_"]');const n=document.querySelector('div[class*="_TextBox_showName_"]');const t=(tb&&tb.innerText||'').replace(/\\s+/g,'');return JSON.stringify({n:(n&&n.innerText||'').replace(/\\s+/g,'').slice(0,6),t:t.slice(0,30)})})()`);

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(4500);

await click(800, 500);
for (let i = 0; i < 30; i++) {
  const gone = await ev(`(()=>{const te=document.querySelector('[class*="title-enter"]');return !te||getComputedStyle(te).display==='none'})()`);
  if (gone) break;
  await sleep(400);
}
await sleep(900);
for (let k = 0; k < 6; k++) {
  const te = await ev(`(()=>!!document.querySelector('div[class*="_Title_main_"]'))()`);
  if (!te) break;
  const btn = await centerOf('div[class*="_Title_button_"]', "开始游戏");
  if (btn) { await click(btn[0], btn[1]); await sleep(2200); } else { await click(800, 500); await sleep(1000); }
}

let last = "";
let idx = 0;
let stuck = 0;
let lastMeta = "";
for (let i = 0; i < MAXC; i++) {
  const bg = await curBg();
  if (bg && bg !== last) {
    last = bg;
    idx++;
    const nm = String(idx).padStart(2, "0");
    await sleep(700);
    await shot(`FA_${nm}_${bg.replace(/\.\w+$/, "")}`);
    const m = await curMeta();
    console.log(`BG ${nm} ${bg}  ${m}`);
  }
  const choiceCount = await ev(`(()=>{const bs=[...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(x=>x.offsetParent!==null);if(!bs.length)return 0;const r=bs[0].getBoundingClientRect();window.__c=[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];return bs.length})()`);
  if (choiceCount > 0) {
    const c = await ev(`JSON.stringify(window.__c)`);
    const [cx, cy] = JSON.parse(c);
    await click(cx, cy);
    await sleep(1200);
  } else {
    await enter();
    await sleep(230);
  }
  const m = await curMeta();
  const introOn = await ev(`(()=>{const i=document.getElementById('introContainer');return !!i&&getComputedStyle(i).display!=='none'})()`);
  if (m === lastMeta && !introOn) { stuck++; if (stuck > 30) { console.log("STUCK at", m); break; } }
  else { stuck = 0; lastMeta = m; }
}

await shot("FA_final");
console.log("done idx=", idx);
ws.close();
child.kill();
process.exit(0);
