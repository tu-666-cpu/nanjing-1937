// 第二轮变体：在 intro 之前插入 wait / say，验证场景切换时序：node tools/_coda-variants2.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = 'D:/金陵1937：最后八天';
const CODA = ROOT + '/game/scene/ending/coda.txt';
const orig = readFileSync(CODA, 'utf8');

const INTRO = `intro:—— 史实复盘 ——|一九三七年十二月十三日，南京沦陷。|三十万以上中国平民和放下武器的军人遇难。|谨以此作，纪念南京大屠杀死难同胞。 -fontSize=small -hold;`;

const variants = {
  D_waitBefore: `; test\nchangeBg:memorial.jpg;\nbgm:memorial.mp3 -next;\nwait:1200;\nsetTextbox:hide;\n${INTRO}\nwait:2000;\n`,
  E_sayFirst: `; test\nchangeBg:memorial.jpg;\nbgm:memorial.mp3 -next;\n:.\nsetTextbox:hide;\n${INTRO}\nwait:2000;\n`,
  F_bgNextThenWait: `; test\nchangeBg:memorial.jpg -next;\nwait:1500;\nsetTextbox:hide;\n${INTRO}\nwait:2000;\n`,
};

for (const [name, body] of Object.entries(variants)) {
  writeFileSync(CODA, body);
  let out = '';
  try {
    out = execFileSync('node', ['tools/probe-coda.mjs', 'CV_' + name], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  } catch (e) { out = String(e.stdout || e.message); }
  const m = out.match(/"disp":\s*"([^"]+)"/);
  const l = out.match(/"lineCount":\s*(\d+)/);
  console.log(`${name}: disp=${m ? m[1] : '?'} lines=${l ? l[1] : '?'}`);
}
writeFileSync(CODA, orig);
console.log('restored');
