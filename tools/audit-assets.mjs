// 校验剧本里所有资源引用是否存在
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

const ROOT = 'D:/金陵1937：最后八天';
const SCENE = join(ROOT, 'game/scene');
const GAME = join(ROOT, 'game');

function walk(d, out = []) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.txt')) out.push(p);
  }
  return out;
}

const DIRMAP = {
  changeBg: 'background',
  changeFigure: 'figure',
  bgm: 'bgm',
  playEffect: 'vocal',
  vocal: 'vocal',
  video: 'video',
};

const missing = [];
const stats = {};
for (const f of walk(SCENE)) {
  const raw = readFileSync(f, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*(changeBg|changeFigure|bgm|playEffect|vocal|video):\s*([^;\s]+)/);
    if (!m) continue;
    const [, cmd, argRaw] = m;
    const arg = argRaw.split(/\s+-/)[0].trim();
    if (!arg || arg === 'none' || arg === '') continue;
    stats[cmd] = (stats[cmd] || 0) + 1;
    const dir = DIRMAP[cmd];
    const p = join(GAME, dir, arg);
    if (!existsSync(p)) missing.push(`${f.replace(ROOT + '/', '')}:${cmd}:${arg}`);
  }
}

console.log('引用统计:', JSON.stringify(stats));
console.log('缺失:', missing.length);
for (const m of missing) console.log('  !', m);
