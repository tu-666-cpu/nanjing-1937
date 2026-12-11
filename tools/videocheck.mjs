// 验证 video: 命令：进游戏后轮询 #playVideoElement，播放中截图，结束后确认回到背景
import { spawn } from "node:child_process";
import fs from "node:fs";

const PORT = process.argv[2] || "5273";
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9389;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfvid`,
  "--window-size=1600,900", "--no-first-run", "--no-default-browser-check",
  "--autoplay-policy=no-user-gesture-required",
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
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((res) => pend.set(i, res)); };
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) return { err: JSON.stringify(r.result.exceptionDetails).slice(0, 200) }; return r.result?.result?.value; };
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
const shot = async (n) => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(`${ROOT}/_shots/${n}.png`, Buffer.from(r.result.data, "base64")); };
const centerOf = async (sel, text) => {
  const r = await ev(`(()=>{const b=[...document.querySelectorAll('${sel}')].find(x=>(x.textContent||'').includes('${text}'));if(!b)return null;const r=b.getBoundingClientRect();if(r.width<2)return null;return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
  return r ? JSON.parse(r) : null;
};

await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(4500);
await click(800, 500);
for (let i = 0; i < 30; i++) {
  const gone = await ev(`(()=>{const te=document.querySelector('[class*="title-enter"]');return !te||getComputedStyle(te).display==='none'})()`);
  if (gone) break; await sleep(400);
}
await sleep(900);
for (let k = 0; k < 6; k++) {
  if (!(await ev(`(()=>!!document.querySelector('div[class*="_Title_main_"]'))()`))) break;
  const b = await centerOf('div[class*="_Title_button_"]', "开始游戏");
  if (b) { await click(b[0], b[1]); await sleep(2200); } else { await click(800, 500); await sleep(1000); }
}

// 走到 day08（出现「十二月八日 · 复廓」文本）后观察视频
let sawVideo = false, frames = 0;
for (let i = 0; i < 260; i++) {
  const st = await ev(`(()=>{const v=document.getElementById('playVideoElement');const t=document.body.innerText;return JSON.stringify({v:!!v,rs:v?v.readyState:-1,ct:v?+v.currentTime.toFixed(2):-1,dur:v?+v.duration.toFixed(2):-1,paused:v?v.paused:null,day8:t.includes('复廓')})})()`);
  const o = typeof st === "string" ? JSON.parse(st) : {};
  if (o.v) {
    if (!sawVideo) { sawVideo = true; console.log("VIDEO START", JSON.stringify(o)); }
    frames++;
    if (frames === 6 || frames === 20 || frames === 40) await shot(`VID_${frames}`);
    await sleep(150);
    continue;   // 视频期间不点，等它自己结束
  }
  if (sawVideo && !o.v) { console.log("VIDEO GONE after samples", frames); await sleep(1200); await shot("VID_after"); break; }
  const choiceCount = await ev(`(()=>{const bs=[...document.querySelectorAll('div[class*="_Choose_item_"]')].filter(x=>x.offsetParent!==null);if(!bs.length)return 0;const r=bs[0].getBoundingClientRect();window.__c=[Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];return bs.length})()`);
  if (choiceCount > 0) { const c = JSON.parse(await ev(`JSON.stringify(window.__c)`)); await click(c[0], c[1]); await sleep(1100); }
  else { await enter(); await sleep(200); }
}
console.log("sawVideo=", sawVideo, "frames=", frames);
ws.close(); child.kill(); process.exit(0);
