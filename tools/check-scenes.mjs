// 用官方 webgal-parser 校验所有场景脚本
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire('D:/金陵1937：最后八天/_toolchain/parser/');
const SceneParser = require('webgal-parser').default;
const { ADD_NEXT_ARG_LIST, SCRIPT_CONFIG } = require('webgal-parser');

const ROOT = process.argv[2] || '.';
const SCENE_DIR = join(ROOT, 'game/scene');

const parser = new SceneParser(undefined, (f) => f, ADD_NEXT_ARG_LIST, SCRIPT_CONFIG);

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : (n.endsWith('.txt') ? [p] : []);
});

const files = walk(SCENE_DIR);
let problems = 0;
const totalCmd = {};

for (const f of files) {
  const raw = readFileSync(f, 'utf8');
  const rel = f.replace(SCENE_DIR + require('path').sep, '').replace(/\\/g, '/');
  let scene;
  try {
    scene = parser.parse(raw, rel, 'game/scene/' + rel);
  } catch (e) {
    console.log(`❌ 解析失败 ${rel}: ${e.message}`);
    problems++; continue;
  }
  const sents = scene.sentenceList || [];
  const lines = [];
  for (const s of sents) {
    totalCmd[s.command] = (totalCmd[s.command] || 0) + 1;
    if (s.command === 'say' && !s.content) lines.push(`空台词 @${s.id}`);
    if (s.command === 'choose') {
      const opts = s.content.split(/(?<!\\)\|/);
      for (const o of opts) {
        const m = o.split(/(?<!\\):/);
        if (m.length < 2 || !m[1]) lines.push(`选项缺跳转: ${o}`);
      }
    }
  }
  // 标签完整性
  const labels = new Set(sents.filter((s) => s.command === 'label').map((s) => s.content));
  const jumps = sents.filter((s) => s.command === 'jumpLabel' || s.command === 'choose');
  for (const j of jumps) {
    const targets = j.command === 'jumpLabel'
      ? [j.content]
      : j.content.split(/(?<!\\)\|/).map((o) => o.split('->').pop().split(/(?<!\\):/)[1]);
    for (const t of targets) {
      if (!t) continue;
      if (/\.txt$/.test(t)) continue;
      if (!labels.has(t)) lines.push(`跳转目标不存在: ${t}`);
    }
  }
  // 场景跳转目标文件存在性
  for (const s of sents.filter((x) => x.command === 'changeScene' || x.command === 'callScene')) {
    const p = join(SCENE_DIR, s.content.trim());
    try { statSync(p); } catch { lines.push(`场景文件不存在: ${s.content}`); }
  }
  const flag = lines.length ? '⚠️' : '✅';
  console.log(`${flag} ${rel}  语句 ${sents.length}`);
  lines.slice(0, 8).forEach((l) => console.log('    - ' + l));
  problems += lines.length;
}

console.log('\n命令统计:', JSON.stringify(totalCmd));
console.log(problems ? `\n共 ${problems} 处问题` : '\n全部通过');
