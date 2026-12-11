// 给《金陵1937》全部场景注入 BGM 与立绘调度
// 规则：每个场景第一个说话人占左槽；之后说话人变化时覆盖右槽；回到左槽人物则移除右槽。
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync, cpSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = 'D:/金陵1937：最后八天';
const SCENE = join(ROOT, 'game/scene');

const FIG = {
  刘参谋: 'liu.png',
  唐长官: 'tang.png',
  叶师长: 'ye.png',
  萧队长: 'xiao.png',
  陈参谋: 'chen.png',
  周先生: 'zhou.png',
};

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.txt') ? [p] : []);
});

const files = walk(SCENE).filter((f) => !f.includes('.bak'));

let stat = { fig: 0, bgm: 0, files: 0 };

for (const f of files) {
  const rel = relative(SCENE, f).replace(/\\/g, '/');
  if (rel === 'start.txt') continue;           // 入口单独处理
  let lines = readFileSync(f, 'utf8').split('\n');
  if (lines.some((l) => /^(-left|-right)\s*$/.test(l.trim()))) continue; // 已注入跳过

  const out = [];
  let leftId = null;      // 左槽角色名
  let rightId = null;     // 右槽角色名
  let curSpeaker = null;
  let injectedBgm = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    // 场景首条 changeBg 之后补 BGM
    if (!injectedBgm && /^changeBg:/.test(line)) {
      out.push(raw);
      const bgmMap = {
        'turn/day05.txt': 'wall.mp3',
        'turn/day06.txt': 'wall.mp3',
        'turn/day07.txt': 'wall.mp3',
        'turn/day08.txt': 'wall.mp3',
        'turn/day09.txt': 'council.mp3',
        'turn/day10.txt': 'wall.mp3',
        'turn/day11.txt': 'council.mp3',
        'turn/day12.txt': 'river.mp3',
        'ending/early.txt': 'ending.mp3',
        'ending/base.txt': 'river.mp3',
        'ending/good.txt': 'river.mp3',
        'ending/best.txt': 'memorial.mp3',
        'ending/coda.txt': 'memorial.mp3',
        'ending/hold.txt': 'memorial.mp3',
      };
      const b = bgmMap[rel];
      if (b) { out.push(`bgm:${b} -next;`); injectedBgm = true; stat.bgm++; }
      continue;
    }

    // 说话人行：`名字:台词` 且名字在 FIG 里
    const m = raw.match(/^(\s*)([^\s:;][^:;]*?):(.*)$/);
    if (m && FIG[m[2]] && !line.startsWith('//')) {
      const sp = m[2];
      if (sp !== curSpeaker) {
        const file = FIG[sp];
        if (sp === leftId) {
          // 回到左槽人物 → 撤掉右槽
          if (rightId) { out.push(`changeFigure:none -id=R -next;`); rightId = null; }
        } else if (leftId === null) {
          out.push(`changeFigure:${file} -id=L -left -next;`);
          leftId = sp; stat.fig++;
        } else {
          out.push(`changeFigure:${file} -id=R -right -next;`);
          rightId = sp; stat.fig++;
        }
        curSpeaker = sp;
      }
    }
    out.push(raw);
  }

  writeFileSync(f, out.join('\n'));
  stat.files++;
}

console.log(JSON.stringify(stat));
