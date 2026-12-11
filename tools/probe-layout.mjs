// 探针：测量引擎画布缩放比与文本框在「引擎内部坐标」下的位置
import { spawn } from "node:child_process";
import fs from "node:fs";

const PORT = process.argv[2] || "5273";
const URL = `http://127.0.0.1:${PORT}/index.html`;
const EDGE =
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

const userData = "D:/金陵1937：最后八天/_toolchain/edge-profile-probe";
const child = spawn(
  EDGE,
  [
    "--headless=new",
    "--disable-gpu",
    "--remote-debugging-port=9334",
    `--user-data-dir=${userData}`,
    "--window-size=1600,900",
    "--no-first-run",
    "--no-default-browser-check",
    "about:blank",
  ],
  { stdio: "ignore" }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://127.0.0.1:9334/json/list");
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error("edge devtools not ready");
}

const ws = new WebSocket(await getWs());
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
};
await new Promise((r) => (ws.onopen = r));

function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res) => pending.set(mid, res));
}

async function evalJs(expr) {
  const r = await send("Runtime.evaluate", {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  });
  return r.result?.result?.value;
}

await send("Page.enable");
await send("Runtime.enable");
await send("Page.navigate", { url: URL });
await sleep(3500);

// 进入游戏
await evalJs(`(()=>{
  const btns=[...document.querySelectorAll('div[class*="_Title_button_"]')];
  const b=btns.find(x=>x.textContent.includes('开始游戏'));
  if(b){b.click();return 'clicked';}
  return 'no-button';
})()`);
await sleep(1500);
for (let i = 0; i < 40; i++) {
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  await sleep(160);
  const has = await evalJs(
    `(()=>{const t=document.querySelector('div[class*="_TextBox_main_"]');return !!(t&&t.innerText.trim().length>4);})()`
  );
  if (has) break;
}

const info = await evalJs(`(()=>{
  const out={};
  const canvas=document.querySelector('canvas');
  const cr=canvas.getBoundingClientRect();
  out.canvasCss={x:cr.x,y:cr.y,w:cr.width,h:cr.height};
  out.canvasAttr={w:canvas.width,h:canvas.height};
  out.scaleX=cr.width/canvas.width;
  out.scaleY=cr.height/canvas.height;
  // 找文本框的祖先链，看 transform scale 从哪里来
  const tb=document.querySelector('div[class*="_TextBox_main_"]');
  let chain=[],el=tb;
  while(el&&el!==document.body){
    const cs=getComputedStyle(el);
    chain.push({cls:(el.className||'').toString().slice(0,60),
                w:Math.round(el.getBoundingClientRect().width),
                h:Math.round(el.getBoundingClientRect().height),
                transform:cs.transform, zoom:cs.zoom,
                fontSize:cs.fontSize});
    el=el.parentElement;
  }
  out.chain=chain;
  // 立绘容器
  const figs=[...document.querySelectorAll('div')].filter(d=>/fig-/.test((d.className||'').toString()));
  out.figEls=figs.slice(0,6).map(d=>{const r=d.getBoundingClientRect();
    return {cls:d.className.toString().slice(0,50),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};});
  return out;
})()`);

fs.writeFileSync("D:/金陵1937：最后八天/_shots/probe.json", JSON.stringify(info, null, 2));
console.log(JSON.stringify(info, null, 2));

ws.close();
child.kill();
process.exit(0);
