// 最小化 coda 变体，定位哪种语句会让 intro 失效：node tools/_coda-min.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = 'D:/金陵1937：最后八天';
const CODA = ROOT + '/game/scene/ending/coda.txt';
const orig = readFileSync(CODA, 'utf8');

const I = `intro:—— 史实复盘 ——|一九三七年十二月十三日，南京沦陷。|谨以此作，纪念南京大屠杀死难同胞。 -fontSize=small -hold;`;

const V = {
  G_introOnly: `; t\n${I}\nwait:9000;\n`,
  H_bg: `; t\nchangeBg:memorial.jpg;\n${I}\nwait:9000;\n`,
  I_bgm: `; t\nbgm:memorial.mp3 -next;\n${I}\nwait:9000;\n`,
  J_hide: `; t\nsetTextbox:hide;\n${I}\nwait:9000;\n`,
};

for (const [n, body] of Object.entries(V)) {
  writeFileSync(CODA, body);
  let out = '';
  try {
    out = execFileSync('node', ['tools/probe-coda.mjs', 'MIN_' + n], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
  } catch (e) { out = String(e.stdout || e.message); }
  const d = (out.match(/"disp":\s*"([^"]+)"/) || [])[1];
  const l = (out.match(/"lineCount":\s*(\d+)/) || [])[1];
  console.log(`${n}: disp=${d} lines=${l}`);
}
writeFileSync(CODA, orig);
console.log('restored');
