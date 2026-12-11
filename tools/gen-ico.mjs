// 生成 icons/favicon.ico（单帧 PNG 包装为 ICO 容器）
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('../_toolchain/img/node_modules/sharp');

const sizes = [16, 32, 48];
const pngs = [];
for (const sz of sizes) {
  const buf = await sharp('game/background/logo.png')
    .resize(sz, sz, { fit: 'contain', background: { r: 8, g: 10, b: 14, alpha: 1 } })
    .png()
    .toBuffer();
  pngs.push({ sz, buf });
}

// ICO 头：6 字节 + 每个条目 16 字节
const count = pngs.length;
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type = 1 (icon)
header.writeUInt16LE(count, 4);

const entries = [];
let offset = 6 + 16 * count;
for (const { sz, buf } of pngs) {
  const e = Buffer.alloc(16);
  e.writeUInt8(sz >= 256 ? 0 : sz, 0); // width
  e.writeUInt8(sz >= 256 ? 0 : sz, 1); // height
  e.writeUInt8(0, 2); // palette
  e.writeUInt8(0, 3); // reserved
  e.writeUInt16LE(1, 4); // color planes
  e.writeUInt16LE(32, 6); // bpp
  e.writeUInt32LE(buf.length, 8); // size
  e.writeUInt32LE(offset, 12); // offset
  offset += buf.length;
  entries.push(e);
}

writeFileSync('icons/favicon.ico', Buffer.concat([header, ...entries, ...pngs.map(p => p.buf)]));
console.log('favicon.ico written', 6 + 16 * count + pngs.reduce((a, p) => a + p.buf.length, 0), 'bytes');
