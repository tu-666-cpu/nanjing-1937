// 把 _shots 里的整页截图压成"读图预算内"的小图，避免 inline base64 撑爆 bili 的 8MiB 直传上限。
// 用法: node shrink.mjs <outDir> <width> <quality> <file...>
//   node shrink.mjs _shots/small 900 72 _shots/t5-01.png _shots/t5-02.png
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const [outDir, widthArg, qualityArg, ...files] = process.argv.slice(2);
if (!outDir || files.length === 0) {
  console.error('usage: node shrink.mjs <outDir> <width> <quality> <file...>');
  process.exit(2);
}
const width = Number(widthArg) || 900;
const quality = Number(qualityArg) || 72;

await fs.mkdir(outDir, { recursive: true });
let before = 0, after = 0;
for (const f of files) {
  const st = await fs.stat(f);
  const out = path.join(outDir, path.basename(f).replace(/\.(png|jpe?g|webp)$/i, '') + `.w${width}.jpg`);
  const buf = await sharp(f)
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' })
    .toBuffer();
  await fs.writeFile(out, buf);
  before += st.size; after += buf.length;
  console.log(`${path.basename(f)}  ${(st.size / 1024).toFixed(0)}KB -> ${(buf.length / 1024).toFixed(0)}KB  ${out}`);
}
console.log(`\nTOTAL ${(before / 1048576).toFixed(2)}MB -> ${(after / 1048576).toFixed(2)}MB  (x${(before / after).toFixed(1)} 缩小)`);
