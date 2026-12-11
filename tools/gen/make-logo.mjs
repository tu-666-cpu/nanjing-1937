import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

// 紧凑版：画布更扁，裁掉多余留白，便于在标题页放大
const W = 1240, H = 300;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="#d69c54" stop-opacity="0.13"/>
      <stop offset="100%" stop-color="#d69c54" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8f1de"/>
      <stop offset="52%" stop-color="#e9ddc2"/>
      <stop offset="100%" stop-color="#c2ad84"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <text x="620" y="128" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif"
        font-size="120" fill="url(#gold)" letter-spacing="18">金陵1937</text>
  <text x="620" y="192" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif"
        font-size="30" fill="#d69c60" letter-spacing="16" opacity="0.9">最 后 的 八 天</text>
  <line x1="470" y1="218" x2="770" y2="218" stroke="#d69c60" stroke-width="1.2" opacity="0.45"/>
  <text x="620" y="252" text-anchor="middle" font-family="Georgia, serif"
        font-size="19" fill="#988d7b" letter-spacing="8">JINLING 1937</text>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile('D:/金陵1937：最后八天/game/logo.png');
const m = await sharp('D:/金陵1937：最后八天/game/logo.png').metadata();
console.log(JSON.stringify({ w: m.width, h: m.height }));
