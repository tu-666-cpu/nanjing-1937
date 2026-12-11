// 纪念墙：夜里的名录墙 + 一盏烛光 + 菊
import sharp from 'sharp';

const W = 1600, H = 900;
const OUT = 'D:/金陵1937：最后八天/game/background/memorial.jpg';

function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const R = rnd(19371213);

/* ---------- 名录：横向排布的细刻字条（抽象为短横线，不做真实姓名） ---------- */
const rows = [];
const COLS = 14, ROWS = 22;
const gx = 250, gy = 190, cw = 78, ch = 26;
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (R() < 0.12) continue; // 空位，像未刻满
    const x = gx + c * cw + R() * 7;
    const y = gy + r * ch + R() * 3;
    const len = 24 + R() * 34;
    const op = 0.16 + R() * 0.3;
    rows.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${len.toFixed(1)}" height="2.4" fill="#c9bda6" opacity="${op.toFixed(2)}"/>`);
  }
}

/* ---------- 墙面 ---------- */
const wall = `
<rect width="${W}" height="${H}" fill="url(#bgG)"/>
<g>
  <rect x="188" y="130" width="1224" height="620" fill="url(#slabG)"/>
  <rect x="188" y="130" width="1224" height="620" fill="none" stroke="#2b2a26" stroke-width="3"/>
  <rect x="176" y="118" width="1248" height="16" fill="#211f1b"/>
  <rect x="176" y="746" width="1248" height="18" fill="#1a1815"/>
</g>
<g opacity="0.9">${rows.join('')}</g>
<rect x="188" y="130" width="1224" height="620" fill="url(#slabShade)"/>`;

/* ---------- 地面 ---------- */
const floor = `
<rect y="768" width="${W}" height="140" fill="url(#floorG)"/>
<rect y="762" width="${W}" height="10" fill="#0c0b0a"/>
<ellipse cx="800" cy="820" rx="520" ry="90" fill="url(#floorGlow)"/>`;

/* ---------- 烛 ---------- */
const candle = `
<g transform="translate(800,706)">
  <ellipse cx="0" cy="54" rx="72" ry="16" fill="#000" opacity="0.55"/>
  <rect x="-9" y="-4" width="18" height="58" rx="3" fill="#ded4bd"/>
  <rect x="-9" y="-4" width="18" height="58" rx="3" fill="url(#candleShade)"/>
  <ellipse cx="0" cy="-6" rx="9" ry="4" fill="#f3e6cd"/>
  <path d="M 0 -8 C 5 -18 4 -26 0 -34 C -4 -26 -5 -18 0 -8 Z" fill="#ffd9a0"/>
  <ellipse cx="0" cy="-20" rx="26" ry="34" fill="url(#flameG)"/>
  <ellipse cx="0" cy="-14" rx="160" ry="200" fill="url(#flameHalo)"/>
</g>`;

/* ---------- 菊 ---------- */
function mum(cx, cy, s, tilt) {
  const petals = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.cos(a) * 12 * s, py = Math.sin(a) * 12 * s;
    petals.push(`<ellipse cx="${(cx + px).toFixed(1)}" cy="${(cy + py).toFixed(1)}" rx="${(9 * s).toFixed(1)}" ry="${(4.4 * s).toFixed(1)}"
      transform="rotate(${(a * 180 / Math.PI).toFixed(1)} ${(cx + px).toFixed(1)} ${(cy + py).toFixed(1)})" fill="#ded6c2" opacity="0.8"/>`);
  }
  return `<g opacity="0.92">
    <path d="M ${cx} ${cy} C ${cx + 10 * tilt} ${cy + 60 * s}, ${cx - 6 * tilt} ${cy + 110 * s}, ${cx + 2 * tilt} ${cy + 150 * s}"
      fill="none" stroke="#3f4238" stroke-width="${2.6 * s}" opacity="0.8"/>
    <path d="M ${cx + 2 * tilt} ${cy + 96 * s} q ${18 * s} -10 ${26 * s} 4" fill="none" stroke="#3f4238" stroke-width="${2 * s}" opacity="0.7"/>
    ${petals.join('')}
    <circle cx="${cx}" cy="${cy}" r="${5.2 * s}" fill="#c9ab72" opacity="0.9"/>
  </g>`;
}

/* ---------- 右侧两名默立者剪影 ---------- */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bgG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#08090b"/>
    <stop offset="46%" stop-color="#111214"/>
    <stop offset="100%" stop-color="#050506"/>
  </linearGradient>
  <linearGradient id="slabG" x1="0.1" y1="0" x2="0.8" y2="1">
    <stop offset="0" stop-color="#33322c"/>
    <stop offset="42%" stop-color="#24231f"/>
    <stop offset="100%" stop-color="#14130f"/>
  </linearGradient>
  <linearGradient id="slabShade" x1="0.3" y1="0" x2="0.7" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.05"/>
    <stop offset="40%" stop-color="#000" stop-opacity="0.02"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.55"/>
  </linearGradient>
  <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#121110"/>
    <stop offset="100%" stop-color="#040404"/>
  </linearGradient>
  <radialGradient id="floorGlow" cx="50%" cy="30%" r="62%">
    <stop offset="0" stop-color="#e8b874" stop-opacity="0.18"/>
    <stop offset="100%" stop-color="#e8b874" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="candleShade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity="0.16"/>
    <stop offset="60%" stop-color="#000" stop-opacity="0.10"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.42"/>
  </linearGradient>
  <radialGradient id="flameG" cx="50%" cy="60%" r="50%">
    <stop offset="0" stop-color="#fff2cf" stop-opacity="0.95"/>
    <stop offset="100%" stop-color="#ffcf88" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="flameHalo" cx="50%" cy="70%" r="50%">
    <stop offset="0" stop-color="#ffc98a" stop-opacity="0.26"/>
    <stop offset="55%" stop-color="#ffc98a" stop-opacity="0.07"/>
    <stop offset="100%" stop-color="#ffc98a" stop-opacity="0"/>
  </radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.16"/></feComponentTransfer>
  </filter>
  <radialGradient id="vig" cx="50%" cy="52%" r="70%">
    <stop offset="36%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.9"/>
  </radialGradient>
</defs>
${wall}
${floor}
${candle}
${mum(300, 640, 1.5, 1)}
${mum(1240, 668, 1.35, -1)}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.55" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(OUT);
console.log('ok ->', OUT);
