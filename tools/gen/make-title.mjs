// 标题背景：南京城墙夜景（雉堞 + 远处火光 + 探照灯 + 低垂云层）
import sharp from 'sharp';
import { resolve } from 'node:path';

const W = 2133, H = 1200;
const OUT = 'D:/金陵1937：最后八天/game/background';

let sd = 19371213;
const rnd = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

const HORIZON = 690;

/* ---------- 天空：从铁灰到地平线暗橙 ---------- */
const sky = `
<defs>
  <linearGradient id="sky" x1="0.2" y1="0" x2="0.8" y2="1">
    <stop offset="0%" stop-color="#10131a"/>
    <stop offset="34%" stop-color="#1b2029"/>
    <stop offset="62%" stop-color="#2b2a2c"/>
    <stop offset="82%" stop-color="#4a3a2c"/>
    <stop offset="94%" stop-color="#6b4a2e"/>
    <stop offset="100%" stop-color="#2a1e16"/>
  </linearGradient>
  <radialGradient id="glow1" cx="0.26" cy="${HORIZON / H}" r="0.34">
    <stop offset="0%" stop-color="#c9752c" stop-opacity="0.55"/>
    <stop offset="45%" stop-color="#8a4a1e" stop-opacity="0.22"/>
    <stop offset="100%" stop-color="#8a4a1e" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow2" cx="0.78" cy="${(HORIZON - 30) / H}" r="0.26">
    <stop offset="0%" stop-color="#b8632a" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#b8632a" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="beam" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0%" stop-color="#cfd6e0" stop-opacity="0.24"/>
    <stop offset="100%" stop-color="#cfd6e0" stop-opacity="0"/>
  </linearGradient>
  <filter id="cloud"><feTurbulence type="fractalNoise" baseFrequency="0.005 0.012" numOctaves="4" seed="11"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.55" intercept="0"/></feComponentTransfer>
    <feGaussianBlur stdDeviation="14"/>
  </filter>
  <filter id="smoke"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="3" seed="23"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.5" intercept="0"/></feComponentTransfer>
    <feGaussianBlur stdDeviation="22"/>
  </filter>
  <filter id="grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="5"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.1" intercept="0"/></feComponentTransfer>
  </filter>
  <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#191b1e"/>
    <stop offset="100%" stop-color="#08090b"/>
  </linearGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#101113"/>
    <stop offset="100%" stop-color="#050506"/>
  </linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#glow1)"/>
<rect width="${W}" height="${H}" fill="url(#glow2)"/>
<rect width="${W}" height="${H}" filter="url(#cloud)" opacity="0.34"/>
`;

/* ---------- 探照灯 ---------- */
const beams = (() => {
  const beams = [
    { x: 1620, y: HORIZON + 6, w: 40, ang: -62, len: 1100 },
    { x: 380, y: HORIZON + 4, w: 34, ang: -74, len: 900 },
    { x: 1980, y: HORIZON + 8, w: 30, ang: -50, len: 800 },
  ];
  return `<g>
  ${beams.map((b) => {
    const a = (b.ang * Math.PI) / 180;
    const dx = Math.cos(a) * b.len, dy = Math.sin(a) * b.len;
    const nx = -Math.sin(a), ny = Math.cos(a);
    const p = (k) => `${(b.x + nx * b.w * k).toFixed(0)},${(b.y + ny * b.w * k).toFixed(0)}`;
    return `<path d="M ${p(0.08)} L ${(b.x + dx + nx * b.w * 4).toFixed(0)},${(b.y + dy + ny * b.w * 4).toFixed(0)} L ${(b.x + dx - nx * b.w * 4).toFixed(0)},${(b.y + dy - ny * b.w * 4).toFixed(0)} L ${p(-0.08)} Z" fill="url(#beam)" opacity="0.5"/>`;
  }).join('\n  ')}
</g>`;
})();

/* ---------- 烟柱 ---------- */
const smoke = (() => {
  const cols = [
    { x: 470, w: 200, h: 470, o: 0.30 },
    { x: 1210, w: 250, h: 380, o: 0.22 },
    { x: 860, w: 150, h: 300, o: 0.16 },
  ];
  return `<g>
  ${cols.map((c) => `<ellipse cx="${c.x}" cy="${HORIZON - c.h / 2}" rx="${c.w}" ry="${c.h / 2}" filter="url(#smoke)" opacity="${c.o}" fill="#3a3430"/>`).join('\n  ')}
</g>`;
})();

/* ---------- 城墙：垛口 + 墙体 ---------- */
const wall = (() => {
  const top = HORIZON;
  const base = HORIZON + 210;
  // 垛口：宽 46 高 34 间隔 34
  let merlons = '';
  const stepW = 80;
  for (let x = -20; x < W + 20; x += stepW) {
    merlons += `<rect x="${x}" y="${top - 34}" width="46" height="36" fill="url(#wallG)"/>`;
  }
  return `
<g>
  <rect x="0" y="${top}" width="${W}" height="${base - top}" fill="url(#wallG)"/>
  ${merlons}
  <rect x="0" y="${top - 2}" width="${W}" height="4" fill="#26282c" opacity="0.7"/>
  ${Array.from({ length: 22 }, (_, i) => `<rect x="${40 + i * 96}" y="${top + 24}" width="3" height="${base - top - 60}" fill="#000" opacity="0.28"/>`).join('')}
  ${Array.from({ length: 4 }, (_, i) => `<rect x="${180 + i * 520}" y="${top + 44}" width="120" height="150" fill="#050506" opacity="0.5" rx="4"/>`).join('')}
</g>`;
})();

/* ---------- 前景地面 ---------- */
const ground = `<rect x="0" y="${HORIZON + 200}" width="${W}" height="${H - HORIZON - 200}" fill="url(#ground)"/>`;

/* ---------- 暗角 ---------- */
const vignette = `
<defs>
  <radialGradient id="vig" cx="50%" cy="46%" r="74%">
    <stop offset="50%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.72"/>
  </radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${sky}
${smoke}
${beams}
${wall}
${ground}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.35"/>
${vignette}
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(resolve(OUT, 'title.jpg'));
console.log('-> title.jpg');
