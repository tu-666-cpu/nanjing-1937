import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'D:/金陵1937：最后八天';
const SCENE = join(ROOT, 'game/scene');
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.txt') ? [p] : []);
});

let n = 0;
for (const f of walk(SCENE)) {
  let lines = readFileSync(f, 'utf8').split('\n');
  if (lines.some((l) => l.includes('-id=CLEAR'))) continue;
  const out = [];
  for (const raw of lines) {
    if (/^\s*(changeScene|callScene):/.test(raw)) {
      out.push('changeFigure:none -id=L -next;', 'changeFigure:none -id=R -next;');
      n++;
    }
    out.push(raw);
  }
  writeFileSync(f, out.join('\n'));
}
console.log('cleared before', n, 'scene transitions');
