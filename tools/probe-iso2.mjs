// 判定：屏幕上那块「浅色矩形」到底来自立绘还是背景。
// 做法：截图 A → 把所有立绘 sprite 的 alpha 设为 0 → 截图 B → 逐像素差分。
// 若 A/B 差分区域是人物轮廓，则人物干净；若是矩形，则立绘自带方框。
import { spawn } from "node:child_process";
import fs from "node:fs";
import crypto from "node:crypto";

const PORT = process.argv[2] || "5273";
const URL = `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}`;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const ROOT = "D:/金陵1937：最后八天";
const DP = 9337;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfiso`,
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
  if (r.result?.exceptionDetails) return { __err: JSON.stringify(r.result.exceptionDetails).slice(0, 200) };
  return r.result?.result?.value;
};
async function shot(path) {
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const buf = Buffer.from(r.result.data, "base64");
  fs.writeFileSync(path, buf);
  return crypto.createHash("md5").update(buf).digest("hex").slice(0, 10);
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: URL });
await sleep(4000);

await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].find(x=>x.textContent.includes('开始游戏'));if(b)b.click();return !!b})()`);
await sleep(1800);
for (let i = 0; i < 40; i++) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await sleep(180);
  const has = await ev(`(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');return !!(t&&t.innerText.trim().length>4)})()`);
  if (has) break;
}
await sleep(800);

const h1 = await shot(`${ROOT}/_shots/isoA.png`);

const kill = await ev(`(()=>{
  const app=(window.PIXIapp&&window.PIXIapp.currentApp)||window.PIXIapp;
  if(!app||!app.stage) return 'no-app';
  let n=0;
  const walk=(o)=>{ if(!o) return;
    if(o.texture && o.texture.width>200 && o.texture.height>200 && o.texture.width<2000){ o.alpha=0; n++; }
    (o.children||[]).forEach(walk); };
  walk(app.stage);
  app.render && app.render();
  return 'hid '+n;
})()`);
console.log("hide:", kill);
await sleep(900);
const h2 = await shot(`${ROOT}/_shots/isoB.png`);

console.log("hashA", h1, "hashB", h2, h1 === h2 ? "SAME(未生效)" : "DIFF");

ws.close();
child.kill();
process.exit(0);
