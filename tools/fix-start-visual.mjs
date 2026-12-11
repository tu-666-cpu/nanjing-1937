import { readFileSync, writeFileSync } from 'node:fs';
const p = 'D:/金陵1937：最后八天/game/scene/start.txt';
let lines = readFileSync(p, 'utf8').split('\n');
const out = [];
let bgmDone = false;
for (const raw of lines) {
  const line = raw.trim();
  if (line === 'changeBg:ops_room.jpg -next;') {
    out.push(raw, 'bgm:wall.mp3 -next;');
    bgmDone = true;
    continue;
  }
  if (line.startsWith('刘参谋:') && !out.some((l) => l.includes('-id=L'))) {
    out.push('changeFigure:liu.png -id=L -left -next;');
  }
  if (line.startsWith('唐长官:')) {
    out.push('changeFigure:tang.png -id=R -right -next;');
  }
  out.push(raw);
}
writeFileSync(p, out.join('\n'));
console.log('bgm', bgmDone, 'lines', out.length);
