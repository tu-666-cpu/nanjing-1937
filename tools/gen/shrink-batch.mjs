// 批量把 _shots 顶层截图压到读图预算内，并按 content hash 去重（重复图只压一份）。
// 用法: node shrink-batch.mjs [srcDir] [outDir] [width] [quality]
//   node shrink-batch.mjs ../.. _shots/small 900 72
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const srcDir = path.resolve(process.argv[2] ?? '_shots');
const outDir = path.resolve(process.argv[3] ?? path.join(srcDir, 'small'));
const width = Number(process.argv[4]) || 900;
const quality = Number(process.argv[5]) || 72;

const EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const entries = (await fs.readdir(srcDir, { withFileTypes: true }))
  .filter((d) => d.isFile() && EXTS.has(path.extname(d.name).toLowerCase()))
  .map((d) => d.name)
  .sort();

await fs.mkdir(outDir, { recursive: true });

const sha = async (p) => crypto.createHash('sha256').update(await fs.readFile(p)).digest('hex').slice(0, 12);

let before = 0;
let after = 0;
const byHash = new Map();   // sha -> out file
const rows = [];
const dupGroups = [];

for (const name of entries) {
  const src = path.join(srcDir, name);
  const size = (await fs.stat(src)).size;
  before += size;
  const h = await sha(src);

  if (byHash.has(h)) {
    const first = byHash.get(h);
    dupGroups.push([name, first]);
    rows.push({ name, size, out: first, beforeKB: size / 1024, afterKB: 0, dup: first });
    continue;
  }

  const out = path.join(outDir, name.replace(/\.(png|jpe?g|webp)$/i, '') + `.w${width}.jpg`);
  const buf = await sharp(src)
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' })
    .toBuffer();
  await fs.writeFile(out, buf);
  byHash.set(h, out);
  after += buf.length;
  rows.push({ name, size, out, beforeKB: size / 1024, afterKB: buf.length / 1024, dup: null });
}

rows.sort((a, b) => b.size - a.size);
for (const r of rows) {
  const tag = r.dup ? `  [重复 → ${path.basename(r.dup)}]` : '';
  const arrow = r.dup ? '已去重' : `${r.afterKB.toFixed(0)}KB`;
  console.log(`${r.name.padEnd(22)} ${r.beforeKB.toFixed(0).padStart(5)}KB -> ${arrow}${tag}`);
}

const uniqBefore = rows.filter((r) => !r.dup).reduce((s, r) => s + r.size, 0);
console.log(`\n文件 ${rows.length} 个，其中重复 ${dupGroups.length} 个 → 唯一 ${byHash.size} 个`);
console.log(`原始合计 ${(before / 1048576).toFixed(2)}MB`);
console.log(`去重后需发送 ${(uniqBefore / 1048576).toFixed(2)}MB  →  压缩后 ${(after / 1048576).toFixed(2)}MB  (x${(uniqBefore / after).toFixed(1)})`);
if (dupGroups.length) console.log(`重复组: ${dupGroups.map(([a, b]) => `${a}=${path.basename(b)}`).join(', ')}`);

await fs.writeFile(
  path.join(outDir, 'manifest.json'),
  JSON.stringify({ width, quality, totalOriginalBytes: before, uniqueOriginalBytes: uniqBefore, totalOutputBytes: after, rows, dupGroups }, null, 2)
);
