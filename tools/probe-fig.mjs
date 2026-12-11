// 列出舞台里所有可见的立绘/图片层
import { spawn } from "node:child_process";
const PORT = process.argv[2] || "5273";
const STEPS = Number(process.argv[3] || 0);
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9352;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfprobe4`,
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
const titleGone = () => ev(`(()=>!document.querySelector('div[class*="_Title_main_"]'))()`);
for (let k = 0; k < 6; k++) {
  if (await titleGone()) break;
  const btn = await centerOf('div[class*="_Title_button_"]', "开始游戏");
  if (btn) { await click(btn[0], btn[1]); await sleep(2200); } else { await click(800, 500); await sleep(1000); }
}
for (let i = 0; i < 60; i++) {
  const has = await ev(`(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');return !!(t&&t.innerText.trim().length>4)})()`);
  if (has) break;
  await enter();
  await sleep(260);
}
await sleep(2000);
for (let s = 0; s < STEPS; s++) { await click(800, 640); await sleep(1000); }
await sleep(800);

console.log("STAGE_DOM:", await ev(`(()=>{
  const out=[];
  document.querySelectorAll('#pixiCanvasContainer div, div[class*="_Stage_"], div[class*="_Figure"], div[class*="_Bg"]').forEach(d=>{
    const cs=getComputedStyle(d); const r=d.getBoundingClientRect();
    if(cs.display==='none'||r.width<4) return;
    out.push((d.className||'#').slice(0,48)+' | '+Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.width)+','+Math.round(r.height)+' | bgimg='+(cs.backgroundImage||'none').slice(0,60));
  });
  return JSON.stringify(out.slice(0,40),null,1);
})()`));

// PIXI 侧：所有 figure 容器
console.log("PIXI_FIG:", await ev(`(()=>{
  const app=(window.PIXIapp&&window.PIXIapp.currentApp)||window.PIXIapp;
  if(!app) return 'no app';
  const out=[];
  const walk=(c,depth)=>{
    if(depth>6) return;
    (c.children||[]).forEach(ch=>{
      const nm=ch.name||ch.constructor?.name||'?';
      if(/fig|Figure|img|Img/i.test(nm)){
        const b=ch.getBounds?ch.getBounds():null;
        out.push(nm+' | alpha='+ch.alpha+' | vis='+ch.visible+' | b='+(b?[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]:'-'));
      }
      walk(ch,depth+1);
    });
  };
  walk(app.stage,0);
  return JSON.stringify(out,null,1);
})()`));

ws.close();
child.kill();
process.exit(0);
