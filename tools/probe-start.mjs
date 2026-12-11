// 捕获点击「开始游戏」时的控制台报错与网络失败
import { spawn } from "node:child_process";
const PORT = process.argv[2] || "5273";
const ROOT = "D:/金陵1937：最后八天";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const DP = 9344;

const child = spawn(EDGE, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${DP}`,
  `--user-data-dir=${ROOT}/_shots/vfprobe3`,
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
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === "Runtime.consoleAPICalled") {
    const txt = (m.params.args || []).map(a => a.value ?? a.description ?? a.type).join(" ");
    console.log("[console." + m.params.type + "]", String(txt).slice(0, 300));
  }
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    console.log("[EXC]", (d.exception?.description || d.text || "").slice(0, 500));
  }
  if (m.method === "Log.entryAdded") {
    console.log("[log." + m.params.entry.level + "]", String(m.params.entry.text).slice(0, 300));
  }
  if (m.method === "Network.loadingFailed") {
    console.log("[NETFAIL]", m.params.type, m.params.errorText);
  }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((res) => pend.set(i, res));
};
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { __err: JSON.stringify(r.result.exceptionDetails).slice(0, 400) };
  return r.result?.result?.value;
};
const click = async (x, y) => {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await sleep(40);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
};

await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");
await send("Network.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html?v=${Date.now()}` });
await sleep(5000);

console.log("--- before click ---");
console.log("title?", await ev(`!!document.querySelector('div[class*="_Title_main_"]')`));
console.log("BTNS:", await ev(`(()=>{const a=[...document.querySelectorAll('div[class*="_Title_button_"]')].map(x=>{const r=x.getBoundingClientRect();return JSON.stringify(x.className).slice(0,40)+'|'+JSON.stringify(x.textContent).slice(0,20)+'|'+Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.width)+','+Math.round(r.height)});return JSON.stringify(a)})()`));
const rect = await ev(`(()=>{const b=[...document.querySelectorAll('div[class*="_Title_button_"]')].find(x=>(x.textContent||'').includes('开始'));if(!b)return null;const r=b.getBoundingClientRect();return JSON.stringify([Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)])})()`);
console.log("btn rect", rect);
const [bx, by] = JSON.parse(rect);
const st=async()=>ev(`(()=>{const te=document.querySelector('[class*="title-enter"]');const wb=document.querySelector('[class*="title-enter__white-background"]');return JSON.stringify({te:te?getComputedStyle(te).opacity+'/'+getComputedStyle(te).display:'none',wb:wb?getComputedStyle(wb).opacity:'none'})})()`);
console.log("S0:",await st());
await click(800,500);
for(let i=0;i<8;i++){await sleep(700);console.log("S"+(i+1)+":",await st());}
console.log("HIT:", await ev(`(()=>{const e=document.elementFromPoint(${bx},${by});if(!e)return 'null';const cs=getComputedStyle(e);return (e.className||'')+'|pe='+cs.pointerEvents+'|z='+cs.zIndex})()`));
console.log("OVERLAYS:", await ev(`(()=>{const out=[];document.querySelectorAll('div').forEach(d=>{const cs=getComputedStyle(d);const r=d.getBoundingClientRect();if(r.width>1400&&r.height>700&&cs.pointerEvents!=='none'&&cs.display!=='none'){out.push((d.className||'').slice(0,50)+'|z='+cs.zIndex+'|op='+cs.opacity)}});return JSON.stringify(out)})()`));
await click(bx, by);
console.log("--- clicked, waiting ---");
for (let i = 0; i < 10; i++) {
  await sleep(1200);
  const st = await ev(`(()=>{
    const t=!!document.querySelector('div[class*="_Title_main_"]');
    const tb=document.querySelector('div[class*="_TextBox_main_"]');
    return JSON.stringify({title:t, txt:(tb&&tb.innerText||'').replace(/\\s+/g,'').slice(0,30)});
  })()`);
  console.log(i, st);
}

ws.close();
child.kill();
process.exit(0);
