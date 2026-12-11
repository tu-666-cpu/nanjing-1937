// 隔离诊断：同一帧分别「有立绘」与「立绘 alpha=0」各截一张，做差
// 目的：确认人物周围那块浅色矩形到底是立绘自带的，还是背景图内容。
import { spawn } from "node:child_process";
import fs from "node:fs";

const PORT = process.argv[2] || "5273";
const URL = `http://127.0.0.1:${PORT}/index.html`;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const userData = "D:/金陵1937：最后八天/_toolchain/edge-profile-iso";

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9335",
  `--user-data-dir=${userData}`, "--window-size=1600,900",
  "--no-first-run", "--no-default-browser-check", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://127.0.0.1:9335/json/list");
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error("devtools not ready");
}

const ws = new WebSocket(await getWs());
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
await new Promise((r) => (ws.onopen = r));
function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res) => pending.set(mid, res));
}
async function evalJs(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) console.error("JS ERR", JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
}
async function shot(path) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path, Buffer.from(r.result.data, "base64"));
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: URL });
await sleep(3500);

await evalJs(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].find(x=>x.textContent.includes('开始游戏'));if(b){b.click();return 1}return 0})()`);
await sleep(1500);
for (let i = 0; i < 40; i++) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await sleep(160);
  const has = await evalJs(`(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');return !!(t&&t.innerText.trim().length>4)})()`);
  if (has) break;
}
await sleep(600);

// 找到 figureContainer（含立绘纹理的那个容器）
const found = await evalJs(`(()=>{
  const app=(window.PIXIapp&&window.PIXIapp.currentApp)||window.PIXIapp;
  const stage=app&&app.stage; if(!stage) return 'no-stage';
  let target=null;
  const walk=(o)=>{ if(!o) return;
    if(o.texture&&o.texture.width===507&&o.texture.height===1320) target=o;
    (o.children||[]).forEach(walk); };
  walk(stage);
  if(!target) return 'no-sprite';
  window.__FIGSPRITE=target;
  return 'ok '+target.texture.width+'x'+target.texture.height+' alpha='+target.alpha;
})()`);
console.log("FIND", found);

await shot("D:/金陵1937：最后八天/_shots/iso_with.png");

await evalJs(`(()=>{ if(!window.__FIGSPRITE) return 'none'; window.__FIGSPRITE.alpha=0; return 'zeroed'; })()`);
await sleep(500);
await shot("D:/金陵1937：最后八天/_shots/iso_without.png");

console.log("done");
ws.close();
child.kill();
process.exit(0);
