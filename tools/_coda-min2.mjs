// 验证 changeBg 后加长 wait 能否保住 intro：node tools/_coda-min2.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = 'D:/金陵1937：最后八天';
const CODA = ROOT + '/game/scene/ending/coda.txt';
const orig = readFileSync(CODA, 'utf8');
const I = `intro:—— 史实复盘 ——|一九三七年十二月十三日，南京沦陷。|谨以此作，纪念南京大屠杀死难同胞。 -fontSize=small -hold;`;

const V = {
  K_wait2600: `; t\nchangeBg:memorial.jpg;\nwait:2600;\n${I}\nwait:9000;\n`,
  L_wait5000: `; t\nchangeBg:memorial.jpg;\nwait:5000;\n${I}\nwait:9000;\n`,
  M_bgImage: `; t\n${I.replace('-fontSize=small -hold;', '-fontSize=small -backgroundImage=memorial.jpg -hold;')}\nwait:9000;\n`,
};

for (const [n, body] of Object.entries(V)) {
  writeFileSync(CODA, body);
  let out = '';
  try {
    out = execFileSync('node', ['tools/probe-coda.mjs', 'MIN2_' + n], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
  } catch (e) { out = String(e.stdout || e.message); }
  const d = (out.match(/"disp":\s*"([^"]+)"/) || [])[1];
  const l = (out.match(/"lineCount":\s*(\d+)/) || [])[1];
  const b = (out.match(/"innerBottom":\s*(\d+)/) || [])[1];
  console.log(`${n}: disp=${d} lines=${l} innerBottom=${b}`);
}
writeFileSync(CODA, orig);
console.log('restored');
