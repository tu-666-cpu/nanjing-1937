// 稳定帧截图 v2：splash → 标题 → 开始游戏 → 跳过 intro(-hold) → 推进 N 步 → 截图
// 用法: node tools/snap.mjs <tag> [steps] [port]
import { spawn } from "node:child_process";
import fs from "node:fs";

const tag = process.argv[2] || "SNAP";
const steps = Number(process.argv[3] || 0);
const PORT = process.argv[4] || "5273";
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9351;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfsnap`,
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
const enter = async () => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
};
const click = async (x, y) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await sleep(40);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
};
const centerOf = async (sel, text) => {
  const r = await ev(`(()=>{const b=[...document.querySelectorAll('${sel}')].find(x=>(x.textContent||'').includes('${text}'));if(!b)return null;const r=b.getBoundingClientRect();if(r.width<2)return null;return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
  return r ? JSON.parse(r) : null;
};

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(4500);

// 1) splash：真实点击后必须等 title-enter 层 display:none（opacity=0 时它仍在吃点击）
await click(800, 500);
for (let i = 0; i < 30; i++) {
  const gone = await ev(`(()=>{const te=document.querySelector('[class*="title-enter"]');return !te || getComputedStyle(te).display==='none'})()`);
  if (gone) break;
  await sleep(400);
}
await sleep(900);

// 2) 开始游戏：真实鼠标点按钮中心；点不到就重试（splash 残留会吞掉第一次点击）
const titleGone = () => ev(`(()=>!document.querySelector('div[class*="_Title_main_"]'))()`);
for (let k = 0; k < 6; k++) {
  if (await titleGone()) break;
  const btn = await centerOf('div[class*="_Title_button_"]', "开始游戏");
  if (btn) { await click(btn[0], btn[1]); await sleep(2200); }
  else { await click(800, 500); await sleep(1000); }
}
console.log("TITLE_GONE", await titleGone());

// 3) intro -hold 需要 Enter 才能继续；一直按到文本框出字
for (let i = 0; i < 60; i++) {
  const has = await ev(`(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');return !!(t&&t.innerText.trim().length>4)})()`);
  if (has) break;
  await enter();
  await sleep(260);
}
await sleep(2400); // 跳过文字淡入

// 4) 推进 N 步：有选项就点第一个，否则点文本框
for (let s = 0; s < steps; s++) {
  const hasChoice = await ev(`(()=>{const bs=[...document.querySelectorAll('div[class*="_Choose_"] button')].filter(x=>x.offsetParent!==null);if(!bs.length)return false;bs[0].click();return true})()`);
  if (hasChoice) { await sleep(1600); continue; }
  await click(800, 640);
  await sleep(900);
}
await sleep(900);

const meta = await ev(`(()=>{
  const tb=document.querySelector('div[class*="_TextBox_main_"]');
  const nm=document.querySelector('div[class*="_TextBox_showName_"]');
  const fig=document.querySelector('div[class*="_Figure_figure_"]');
  let fb=null;
  if(fig){const r=fig.getBoundingClientRect();fb=[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];}
  return JSON.stringify({name:(nm&&nm.innerText||'').replace(/\\s+/g,''),
    txt:(tb&&tb.innerText||'').replace(/\\s+/g,'').slice(0,40),
    fig:fb, title:!!document.querySelector('div[class*="_Title_main_"]')});
})()`);
console.log("META", meta);

const r = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(`${ROOT}/_shots/${tag}.png`, Buffer.from(r.result.data, "base64"));
console.log("saved", `${tag}.png`);

ws.close();
child.kill();
process.exit(0);
