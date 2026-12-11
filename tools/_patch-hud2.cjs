// 修 HUD：只取可见文本框 + 去掉三层叠字造成的三倍重复
const fs = require('fs');
const P = 'D:/金陵1937：最后八天/index.html';
let s = fs.readFileSync(P, 'utf8');

const OLD = `          let text = "";
          const box = document.querySelector('[class*="_TextBox_main_"]');
          if (box) text = box.textContent || "";
          if (!text) text = document.body ? document.body.textContent || "" : "";`;

const NEW = `          let text = "";
          const box = visibleBox();
          if (box) text = plainText(box);
          if (!text) text = document.body ? document.body.textContent || "" : "";`;

if (!s.includes(OLD)) { console.error('OLD not found'); process.exit(1); }
s = s.replace(OLD, NEW);

// 注入两个辅助函数（放在 scan 之前）
const ANCHOR = `        const scan = () => {`;
const HELPERS = `        // 取「当前正在显示」的文本框：DOM 里常驻一个隐藏的背景文本框，
        // querySelector 的第一个匹配往往是它（textContent 为空），必须按可见性挑。
        const visibleBox = () => {
          const all = document.querySelectorAll('[class*="_TextBox_main_"]');
          let last = null;
          for (const b of all) {
            const st = getComputedStyle(b);
            const r = b.getBoundingClientRect();
            if (st.display === "none" || st.visibility === "hidden") continue;
            if (parseFloat(st.opacity || "1") < 0.05) continue;
            if (r.width < 4 || r.height < 4) continue;
            if (!b.querySelector('[class*="_TextBox_textElement"]')) continue;
            last = b;
          }
          return last;
        };

        // WebGAL 每个字由三层叠印组成（占位 / 渐变外层 / 描边内层），
        // textContent 会把同一个字读三遍。优先只取外层，读不到再按三倍去重。
        const plainText = (box) => {
          const outer = box.querySelectorAll('[class*="_outer_"]');
          if (outer.length) {
            let out = "";
            for (const o of outer) out += o.textContent || "";
            if (out) return out;
          }
          const t = box.textContent || "";
          if (!t) return "";
          // 逐字检查是否三连重复，是则每三个取一个
          let tripled = t.length >= 3;
          for (let i = 0; tripled && i + 2 < t.length; i += 3) {
            if (!(t[i] === t[i + 1] && t[i + 1] === t[i + 2])) tripled = false;
          }
          if (!tripled) return t;
          let out = "";
          for (let i = 0; i < t.length; i += 3) out += t[i];
          return out;
        };

        const scan = () => {`;

if (!s.includes(ANCHOR)) { console.error('anchor not found'); process.exit(1); }
s = s.replace(ANCHOR, HELPERS);

fs.writeFileSync(P, s);
console.log('patched');
