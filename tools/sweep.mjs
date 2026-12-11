// 全流程扫图：沿「第一个选项」路径推进，每 N 步存一帧，用于目视复核
// 用法: node tools/sweep.mjs <prefix> [clicks] [everyN] [port]
import { spawn } from "node:child_process";
import fs from "node:fs";

const prefix = process.argv[2] || "SW";
const CLICKS = Number(process.argv[3] || 60);
const EVERY = Number(process.argv[4] || 6);
const PORT = process.argv[5] || "5273";
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9361;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfsweep`,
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
const click = async (x, y) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await sleep(40);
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

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(4500);

// splash
await click(800, 500);
for (let i = 0; i < 30; i++) {
  const gone = await ev(`(()=>{const te=document.querySelector('[class*="title-enter"]');return !te||getComputedStyle(te).display==='none'})()`);
  if (gone) break;
  await sleep(400);
}
await sleep(900);
const titleGone = () => ev(`(()=>!document.querySelector('div[class*="_Title_main_"]'))()`);
for (let k = 0; k < 6; k++) {
  if (await titleGone()) break;
  const btn = await centerOf('div[class*="_Title_button_"]', "开始游戏");
  if (btn) { await click(btn[0], btn[1]); await sleep(2200); } else { await click(800, 500); await sleep(1000); }
}

await shot(`${prefix}_00_intro`);

for (let i = 0; i < CLICKS; i++) {
  // 选项优先
  const choiceCount = await ev(`(()=>{const bs=[...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(x=>x.offsetParent!==null);if(!bs.length)return 0;const r=bs[0].getBoundingClientRect();window.__c=[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];return bs.length})()`);
  if (choiceCount > 0) {
    const c = await ev(`JSON.stringify(window.__c)`);
    const [cx, cy] = JSON.parse(c);
    await click(cx, cy);
    await sleep(1500);
  } else {
    await enter();
    await sleep(300);
  }
  if ((i + 1) % EVERY === 0) {
    const nm = String(i + 1).padStart(2, "0");
    await shot(`${prefix}_${nm}`);
    const meta = await ev(`(()=>{const tb=document.querySelector('div[class*="_TextBox_main_"]');const n=document.querySelector('div[class*="_TextBox_showName_"]');return ((n&&n.innerText||'').replace(/\\s+/g,''))+':'+((tb&&tb.innerText||'').replace(/\\s+/g,'').slice(0,26))})()`);
    console.log(nm, meta);
  }
}

ws.close();
child.kill();
process.exit(0);
