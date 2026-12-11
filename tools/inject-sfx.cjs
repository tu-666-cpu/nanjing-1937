// 把程序化音效接入剧本：每天开场在 bgm 之后追加一条 playEffect
const fs = require('fs');
const path = require('path');
const ROOT = 'D:/金陵1937：最后八天/game/scene';

const MAP = {
  'turn/day05.txt': 'sfx-gun.mp3',
  'turn/day07.txt': 'sfx-gun.mp3',
  'turn/day09.txt': 'sfx-alarm.mp3',
  'turn/day10.txt': 'sfx-blast.mp3',
  'turn/day11.txt': 'sfx-paper.mp3',
  'turn/day12.txt': 'sfx-crowd.mp3',
  'ending/early.txt': 'sfx-bell.mp3',
  'ending/best.txt': 'sfx-bell.mp3',
  'ending/base.txt': 'sfx-crowd.mp3',
  'ending/good.txt': 'sfx-bell.mp3',
};

let added = 0;
for (const [rel, sfx] of Object.entries(MAP)) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { console.log('skip', rel); continue; }
  const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
  if (lines.some((l) => l.startsWith(`playEffect:${sfx}`))) { console.log('has', rel); continue; }
  const i = lines.findIndex((l) => l.startsWith('bgm:'));
  const at = i >= 0 ? i + 1 : lines.findIndex((l) => l.trim() !== '' && !l.startsWith(';'));
  lines.splice(at, 0, `playEffect:${sfx} -next;`);
  fs.writeFileSync(p, lines.join('\n'));
  added++;
  console.log('+', rel, sfx);
}
console.log('added', added);
