// 移除剧本里所有台词的 -vocal= 参数（配音全部取消）
// 用法: node tools/strip-vocal.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCENE = path.join(ROOT, 'game', 'scene');
const dry = process.argv.includes('--dry');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.txt')) out.push(p);
  }
  return out;
}

const files = walk(SCENE);
let totalLines = 0;
let totalFiles = 0;

for (const f of files) {
  const raw = fs.readFileSync(f, 'utf8');
  const lines = raw.split(/\r?\n/);
  let n = 0;
  const out = lines.map((line) => {
    if (!line.includes('-vocal=')) return line;
    // 去掉 " -vocal=xxx.mp3"（可能出现在末尾，也可能后面还有分号）
    const next = line.replace(/\s+-vocal=[^\s;]+/g, '');
    if (next !== line) n++;
    return next;
  });
  if (n > 0) {
    totalFiles++;
    totalLines += n;
    console.log(`${path.relative(ROOT, f).replace(/\\/g, '/')}: ${n} 行`);
    if (!dry) fs.writeFileSync(f, out.join('\n'), 'utf8');
  }
}

console.log(`--- ${dry ? '预演' : '已写入'}：${totalFiles} 个文件，${totalLines} 行 ---`);
