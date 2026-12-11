const fs = require('fs');
const p = 'D:/金陵1937：最后八天/index.html';
let s = fs.readFileSync(p, 'utf8');

const startMark = 'const scan = () => {';
const endMark = 'const schedule = () => {';
const i = s.indexOf(startMark);
const j = s.indexOf(endMark);
if (i < 0 || j < 0) throw new Error('scan block not found');

const newScan = `const scan = () => {
          queued = false;
          // 只读「当前这一句」所在的文本框，避免读到回想/历史记录里更早的日期。
          // WebGAL 的正文按字拆成 span，textContent 拼接后与原文一致。
          let text = "";
          const box = document.querySelector('[class*="_TextBox_main_"]');
          if (box) text = box.textContent || "";
          if (!text) text = document.body ? document.body.textContent || "" : "";

          let day = NaN;
          let m;
          RE.lastIndex = 0;
          while ((m = RE.exec(text)) !== null) day = cn2num(m[1]);

          if (day >= 1 && day <= 31) {
            const label = "1937.12." + String(day).padStart(2, "0");
            if (label === shown && domMatched) {
              render();
              return;
            }
            domMatched = true;
            diagDrawn = false;
            paint(day, false);
            remember(day);
            return;
          }

          if (DEBUG && !diagDrawn) {
            showDiag();
            return;
          }
          render();
        };

        `;

s = s.slice(0, i) + newScan + s.slice(j);
fs.writeFileSync(p, s);
console.log('patched', s.length);
