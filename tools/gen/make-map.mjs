// 南京城防要图 —— 手绘军事地图风格（无文字，避免字体缺字）
import sharp from 'sharp';
import { resolve } from 'node:path';

const W = 2133, H = 1200;
const OUT = 'D:/金陵1937：最后八天/game/background';

// 伪随机
let seed = 20251213;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

/* ---------- 纸基 ---------- */
const paper = `
<defs>
  <linearGradient id="pg" x1="0.1" y1="0" x2="0.9" y2="1">
    <stop offset="0%" stop-color="#e6d7b4"/>
    <stop offset="45%" stop-color="#dcc9a0"/>
    <stop offset="100%" stop-color="#cbb488"/>
  </linearGradient>
  <radialGradient id="vig" cx="50%" cy="46%" r="72%">
    <stop offset="55%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#3a2c18" stop-opacity="0.42"/>
  </radialGradient>
  <filter id="grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" seed="7"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.14" intercept="0"/></feComponentTransfer>
  </filter>
  <filter id="blot">
    <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="19"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.30" intercept="0"/></feComponentTransfer>
  </filter>
  <filter id="soft"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#pg)"/>
<rect width="${W}" height="${H}" filter="url(#blot)" opacity="0.5"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.55"/>
`;

/* ---------- 长江 ---------- */
const river = (() => {
  const pts = [[0, 120], [180, 210], [300, 360], [340, 520], [300, 700], [250, 880], [230, 1050], [260, 1200]];
  const d1 = pts.map((p, i) => (i ? `L ${p[0]} ${p[1]}` : `M ${p[0]} ${p[1]}`)).join(' ');
  const d2 = pts.map((p) => `L ${p[0] + 150} ${p[1]}`).reverse().join(' ');
  return `
  <g opacity="0.9">
    <path d="${d1} ${d2} Z" fill="#7f9cae" opacity="0.55"/>
    <path d="${d1} ${d2} Z" fill="none" stroke="#4e6b7c" stroke-width="3" opacity="0.85"/>
    ${Array.from({ length: 9 }, (_, i) => {
      const y = 160 + i * 118;
      return `<path d="M ${60 + i * 8} ${y} q 60 -14 120 0 q 60 14 120 0" fill="none" stroke="#4e6b7c" stroke-width="1.6" opacity="0.4"/>`;
    }).join('\n    ')}
  </g>`;
})();

/* ---------- 城墙（南京城墙轮廓，简化折线） ---------- */
const WALL = [
  [560, 300], [760, 258], [980, 248], [1200, 268], [1400, 300], [1560, 350],
  [1620, 470], [1600, 620], [1560, 760], [1470, 880], [1300, 960],
  [1120, 990], [940, 960], [800, 900], [700, 800], [620, 660], [570, 500], [560, 300],
];
const wallPath = WALL.map((p, i) => (i ? `L ${p[0]} ${p[1]}` : `M ${p[0]} ${p[1]}`)).join(' ');

const gates = [
  { x: 582, y: 470, dir: 'v', name: 'yi' },   // 挹江门
  { x: 806, y: 908, dir: 'h' },               // 定淮门一带
  { x: 1010, y: 984, dir: 'h' },              // 中华门
  { x: 1470, y: 878, dir: 'd' },              // 光华门
  { x: 1612, y: 620, dir: 'v' },              // 中山门
  { x: 1566, y: 352, dir: 'd' },              // 太平门
];

const wall = `
<g>
  <path d="${wallPath}" fill="none" stroke="#3d2f1d" stroke-width="11" stroke-linejoin="round" opacity="0.86"/>
  <path d="${wallPath}" fill="none" stroke="#d8c69e" stroke-width="4.5" stroke-linejoin="round" opacity="0.9"/>
  <path d="${wallPath}" fill="none" stroke="#3d2f1d" stroke-width="1.6" stroke-linejoin="round" opacity="0.7"/>
  ${gates.map((g) => `<rect x="${g.x - 13}" y="${g.y - 13}" width="26" height="26" fill="#d8c69e" stroke="#3d2f1d" stroke-width="3.4" transform="rotate(${g.dir === 'v' ? 0 : 45} ${g.x} ${g.y})"/>`).join('\n  ')}
</g>`;

/* ---------- 紫金山 / 山地晕滃 ---------- */
const hills = (() => {
  const c = [[1720, 300], [1810, 250], [1900, 268], [1950, 340], [1900, 410], [1790, 400], [1700, 360]];
  const d = c.map((p, i) => (i ? `L ${p[0]} ${p[1]}` : `M ${p[0]} ${p[1]}`)).join(' ') + ' Z';
  const lines = Array.from({ length: 7 }, (_, i) => {
    const k = 1 - i * 0.11;
    const cx = 1825, cy = 330;
    const pts = c.map((p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
    return `<path d="${pts.map((p, j) => (j ? `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `M ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)).join(' ')} Z" fill="none" stroke="#6b5735" stroke-width="1.7" opacity="${0.28 + i * 0.05}"/>`;
  }).join('\n    ');
  return `<g><path d="${d}" fill="#c3ae84" opacity="0.55"/>${lines}</g>`;
})();

/* ---------- 等高线（西北丘陵） ---------- */
const contour = (() => {
  let s = '';
  for (let i = 0; i < 6; i++) {
    s += `<ellipse cx="${300 + i * 12}" cy="${330 + i * 26}" rx="${150 - i * 14}" ry="${60 - i * 5}" fill="none" stroke="#8a7452" stroke-width="1.2" opacity="0.28" transform="rotate(-18 ${300 + i * 12} ${330 + i * 26})"/>`;
  }
  return `<g>${s}</g>`;
})();

/* ---------- 敌军进攻箭头（红） ---------- */
const arrows = (() => {
  const A = [
    { x1: 2010, y1: 560, x2: 1650, y2: 640 },
    { x1: 2000, y1: 760, x2: 1560, y2: 830 },
    { x1: 1930, y1: 940, x2: 1180, y2: 990 },
    { x1: 1980, y1: 420, x2: 1600, y2: 400 },
  ];
  return `<g stroke="#9c2b22" fill="#9c2b22" opacity="0.86">
    ${A.map((a) => {
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
      const hx = a.x2, hy = a.y2;
      const l = 40, w = 20;
      const p1 = [hx - l * Math.cos(ang) + w * Math.sin(ang), hy - l * Math.sin(ang) - w * Math.cos(ang)];
      const p2 = [hx - l * Math.cos(ang) - w * Math.sin(ang), hy - l * Math.sin(ang) + w * Math.cos(ang)];
      return `<path d="M ${a.x1} ${a.y1} L ${hx - l * Math.cos(ang)} ${hy - l * Math.sin(ang)}" stroke-width="7" stroke-dasharray="34 16" fill="none"/>
      <path d="M ${hx} ${hy} L ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} Z"/>`;
    }).join('\n    ')}
  </g>`;
})();

/* ---------- 我军阵地（蓝方块 + 番号点） ---------- */
const units = [
  [700, 420], [760, 520], [700, 620], [820, 700], [900, 800],
  [1040, 880], [1180, 900], [1300, 860], [1420, 780], [1500, 700],
  [1490, 560], [1440, 470], [1340, 400], [1200, 360], [1060, 350], [900, 360], [820, 390],
  [640, 760], [1010, 700], [1150, 620],
];
const blueUnits = `<g>
  ${units.map(([x, y], i) => `
    <rect x="${x - 15}" y="${y - 11}" width="30" height="22" fill="#334f78" opacity="0.92" transform="rotate(${i % 3 === 0 ? 0 : i % 3 === 1 ? 45 : -20} ${x} ${y})"/>
    <rect x="${x - 15}" y="${y - 11}" width="30" height="22" fill="none" stroke="#e8dcbb" stroke-width="1.4" transform="rotate(${i % 3 === 0 ? 0 : i % 3 === 1 ? 45 : -20} ${x} ${y})"/>`).join('')}
</g>`;

/* ---------- 网格 + 图廓 ---------- */
const grid = (() => {
  let s = '';
  for (let x = 200; x < W; x += 200) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#7b6543" stroke-width="1" opacity="0.16"/>`;
  for (let y = 200; y < H; y += 200) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#7b6543" stroke-width="1" opacity="0.16"/>`;
  return `<g>${s}</g>`;
})();

const frame = `
<g>
  <rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="#4a3a22" stroke-width="4" opacity="0.55"/>
  <rect x="46" y="46" width="${W - 92}" height="${H - 92}" fill="none" stroke="#4a3a22" stroke-width="1.4" opacity="0.4"/>
  ${Array.from({ length: 14 }, (_, i) => {
    const x = 60 + i * 150;
    return `<line x1="${x}" y1="34" x2="${x}" y2="52" stroke="#4a3a22" stroke-width="2" opacity="0.5"/>`;
  }).join('')}
</g>`;

/* ---------- 指北针 ---------- */
const compass = `
<g transform="translate(1900 1080)" opacity="0.66">
  <circle r="46" fill="none" stroke="#4a3a22" stroke-width="2"/>
  <circle r="34" fill="none" stroke="#4a3a22" stroke-width="1"/>
  <path d="M 0 -52 L 13 0 L 0 14 L -13 0 Z" fill="#4a3a22"/>
  <path d="M 0 52 L 10 0 L 0 14 L -10 0 Z" fill="#7b6543" opacity="0.6"/>
</g>`;

/* ---------- 地名标注 ---------- */
const LBL = 'font-family="SimSun, Microsoft YaHei, serif"';
const labels = (() => {
  const mk = (x, y, t, size, rot, anchor, op) => `<text x="${x}" y="${y}" ${LBL}
    font-size="${size}" text-anchor="${anchor || 'middle'}" letter-spacing="${size * 0.16}"
    fill="#3a2c1a" opacity="${op || 0.78}"
    ${rot ? `transform="rotate(${rot} ${x} ${y})"` : ''}
    stroke="#e8dcc0" stroke-width="${size * 0.28}" stroke-opacity="0.55" paint-order="stroke">${t}</text>`;
  return `<g>
    ${mk(110, 830, '长　江', 32, -76, 'middle', 0.58)}
    ${mk(1830, 214, '紫金山', 30, 0, 'middle', 0.8)}
    ${mk(300, 560, '挹江门', 25, 0, 'end')}
    ${mk(806, 956, '定淮门', 24, 0, 'middle')}
    ${mk(1032, 1032, '中华门', 25, 0, 'middle')}
    ${mk(1444, 926, '光华门', 25, 0, 'end')}
    ${mk(1548, 602, '中山门', 25, 0, 'end')}
    ${mk(1600, 320, '太平门', 25, 0, 'start')}
    ${mk(300, 226, '下　关', 24, 0, 'middle', 0.7)}
    ${mk(1092, 1108, '雨花台', 24, 0, 'middle', 0.7)}
  </g>`;
})();

/* ---------- 折痕 / 污渍 ---------- */
const wear = (() => {
  const stains = Array.from({ length: 16 }, () => {
    const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 190;
    return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="#8b6f42" opacity="${(0.02 + rnd() * 0.04).toFixed(3)}" filter="url(#soft)"/>`;
  }).join('\n  ');
  return `<g>
  <line x1="${W / 2}" y1="0" x2="${W / 2}" y2="${H}" stroke="#7a6140" stroke-width="3" opacity="0.10"/>
  <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#7a6140" stroke-width="3" opacity="0.10"/>
  ${stains}
</g>`;
})();

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${paper}
${grid}
${river}
${contour}
${hills}
${wall}
${blueUnits}
${arrows}
${labels}
${compass}
${frame}
${wear}
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toFile(resolve(OUT, 'map.jpg'));
console.log('-> map.jpg');
