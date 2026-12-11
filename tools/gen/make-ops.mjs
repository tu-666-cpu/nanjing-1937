// 指挥部办公室：夜景 / 吊灯 / 作战图板 / 桌面地图 / 前景椅背
import sharp from 'sharp';

const W = 1600, H = 900;
const OUT = 'D:/金陵1937：最后八天/game/background/ops_room.jpg';

function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const R = rnd(20251205);

/* ---------- 作战图板 ---------- */
const bw = 560, bh = 340, bx = 860, by = 96;
const grid = [];
for (let i = 1; i < 11; i++) grid.push(`<line x1="${bx + (bw / 11) * i}" y1="${by}" x2="${bx + (bw / 11) * i}" y2="${by + bh}" stroke="#6a5a3e" stroke-width="1" opacity="0.3"/>`);
for (let i = 1; i < 7; i++) grid.push(`<line x1="${bx}" y1="${by + (bh / 7) * i}" x2="${bx + bw}" y2="${by + (bh / 7) * i}" stroke="#6a5a3e" stroke-width="1" opacity="0.3"/>`);
const pins = Array.from({ length: 24 }, () => {
  const x = bx + 36 + R() * (bw - 72);
  const y = by + 36 + R() * (bh - 72);
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.2 + R() * 2).toFixed(1)}" fill="${R() > 0.64 ? '#a8452c' : '#35577f'}" opacity="0.88"/>`;
}).join('');

const board = `
<g>
  <rect x="${bx - 16}" y="${by - 16}" width="${bw + 32}" height="${bh + 32}" fill="#0f0c08" opacity="0.92"/>
  <rect x="${bx - 6}" y="${by - 6}" width="${bw + 12}" height="${bh + 12}" fill="#3a2f1e" opacity="0.7"/>
  <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#bfab7f"/>
  ${grid.join('')}
  <path d="M ${bx + 90} ${by + 262} Q ${bx + 220} ${by + 206} ${bx + 330} ${by + 232} T ${bx + 480} ${by + 182}"
    fill="none" stroke="#8a3324" stroke-width="3" stroke-dasharray="12 9" opacity="0.72"/>
  <path d="M ${bx + 70} ${by + 96} L ${bx + 178} ${by + 146} L ${bx + 148} ${by + 234}"
    fill="none" stroke="#33507a" stroke-width="3" opacity="0.7"/>
  ${pins}
  <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="url(#boardShade)"/>
  <path d="M ${bx - 16} ${by + bh + 16} L ${bx + bw + 16} ${by + bh + 16} L ${bx + bw + 26} ${by + bh + 34} L ${bx - 26} ${by + bh + 34} Z" fill="#000" opacity="0.25"/>
</g>`;

/* ---------- 后墙 ---------- */
const wall = `
<rect width="${W}" height="${H}" fill="url(#wallG)"/>
<g opacity="0.16">
  ${Array.from({ length: 7 }, (_, i) => `<rect x="0" y="${140 + i * 74}" width="${W}" height="2" fill="#000"/>`).join('')}
  ${Array.from({ length: 3 }, (_, i) => `<rect x="${180 + i * 470}" y="0" width="2" height="600" fill="#000"/>`).join('')}
</g>
<rect y="536" width="${W}" height="120" fill="#05070a" opacity="0.55"/>
<rect y="600" width="${W}" height="300" fill="url(#floorG)"/>`;

/* ---------- 左侧窗（遮光） ---------- */
const win = `
<g>
  <rect x="88" y="118" width="292" height="392" fill="#06080c"/>
  <rect x="88" y="118" width="292" height="392" fill="none" stroke="#1d2229" stroke-width="10"/>
  <path d="M 234 118 L 234 510" stroke="#1d2229" stroke-width="8"/>
  <path d="M 88 314 L 380 314" stroke="#1d2229" stroke-width="8"/>
  <g>
    <rect x="96" y="126" width="130" height="180" fill="#16140f"/>
    <rect x="242" y="126" width="130" height="180" fill="#16140f"/>
    <rect x="96" y="322" width="130" height="180" fill="#16140f"/>
    <rect x="242" y="322" width="130" height="180" fill="#16140f"/>
  </g>
  <rect x="230" y="126" width="10" height="188" fill="#f6d39a" opacity="0.34"/>
  <rect x="230" y="126" width="10" height="188" fill="url(#leak)" opacity="0.6"/>
  <rect x="230" y="326" width="10" height="176" fill="#f6d39a" opacity="0.20"/>
</g>`;

/* ---------- 吊灯 ---------- */
const lamp = `
<g>
  <path d="M 800 0 L 800 66" stroke="#15181d" stroke-width="3"/>
  <ellipse cx="800" cy="112" rx="34" ry="9" fill="#0d0f13" opacity="0.7"/>
  <path d="M 730 158 C 736 112, 864 112, 870 158 Z" fill="#191d23"/>
  <path d="M 730 158 C 736 112, 864 112, 870 158 Z" fill="none" stroke="#2b323b" stroke-width="2"/>
  <path d="M 730 158 L 870 158" stroke="#3a4149" stroke-width="2.5" opacity="0.8"/>
  <ellipse cx="800" cy="160" rx="42" ry="10" fill="#ffe0ae" opacity="0.9"/>
  <ellipse cx="800" cy="612" rx="620" ry="360" fill="url(#coneG)"/>
  <ellipse cx="800" cy="160" rx="300" ry="120" fill="url(#haloG)"/>
</g>`;

/* ---------- 桌面（梯形，带前缘） ---------- */
const desk = `
<path d="M 150 604 L 1450 604 L 1720 900 L -120 900 Z" fill="url(#deskG)"/>
<path d="M 150 604 L 1450 604 L 1462 628 L 138 628 Z" fill="#7a5a34" opacity="0.55"/>
<path d="M 150 604 L 1450 604 L 1452 610 L 148 610 Z" fill="#a67c48" opacity="0.45"/>
<ellipse cx="800" cy="700" rx="620" ry="200" fill="url(#deskGlow)"/>`;

/* ---------- 桌面地图（强透视） ---------- */
const map = `
<g transform="translate(0,0)">
  <path d="M 430 650 L 1180 650 L 1240 880 L 372 880 Z" fill="#c9b689"/>
  <path d="M 430 650 L 1180 650 L 1240 880 L 372 880 Z" fill="url(#mapShade)"/>
  <g stroke="#94815c" stroke-width="1.1" opacity="0.5">
    ${Array.from({ length: 8 }, (_, i) => {
      const t = (i + 1) / 9;
      const xl = 430 + (372 - 430) * t, xr = 1180 + (1240 - 1180) * t, y = 650 + 230 * t;
      return `<line x1="${xl.toFixed(0)}" y1="${y.toFixed(0)}" x2="${xr.toFixed(0)}" y2="${y.toFixed(0)}"/>`;
    }).join('')}
    ${Array.from({ length: 7 }, (_, i) => {
      const xT = 430 + (750 / 7) * i, xB = 372 + (868 / 7) * i;
      return `<line x1="${xT.toFixed(0)}" y1="650" x2="${xB.toFixed(0)}" y2="880"/>`;
    }).join('')}
  </g>
  <path d="M 470 780 Q 640 726 790 756 T 1090 716" fill="none" stroke="#2f4f7a" stroke-width="7" opacity="0.6"/>
  <path d="M 470 700 Q 660 742 830 700 T 1120 742" fill="none" stroke="#8f3a2a" stroke-width="4.5" stroke-dasharray="16 12" opacity="0.72"/>
  <circle cx="800" cy="748" r="20" fill="none" stroke="#8f3a2a" stroke-width="4" opacity="0.8"/>
  <circle cx="800" cy="748" r="6" fill="#8f3a2a" opacity="0.85"/>
  <g fill="#35577f" opacity="0.66">
    ${Array.from({ length: 6 }, () => {
      const x = 470 + R() * 620, y = 672 + R() * 180;
      return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="15" height="15" transform="rotate(${(R() * 30 - 15).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
    }).join('')}
  </g>
  <path d="M 430 650 L 1180 650 L 1240 880 L 372 880 Z" fill="none" stroke="#8b7752" stroke-width="3"/>
</g>`;

/* ---------- 道具 ---------- */
const props = `
<g>
  <ellipse cx="1300" cy="700" rx="66" ry="20" fill="#0d0a06" opacity="0.6"/>
  <ellipse cx="1300" cy="694" rx="60" ry="18" fill="#cfc7b2"/>
  <ellipse cx="1300" cy="690" rx="44" ry="12" fill="#a89f8c"/>
  <rect x="1278" y="656" width="44" height="32" rx="7" fill="#c6beab"/>
  <path d="M 1322 662 Q 1344 662 1344 674 Q 1344 686 1322 686" fill="none" stroke="#c6beab" stroke-width="7"/>
</g>
<g>
  <path d="M 300 660 l 168 -12 l 10 92 l -168 12 z" fill="#ddd0b4" opacity="0.95"/>
  <path d="M 300 660 l 168 -12 l 10 92 l -168 12 z" fill="url(#paperShade)"/>
  <g stroke="#6f5d3f" stroke-width="2" opacity="0.5">
    <path d="M 320 692 l 130 -9"/><path d="M 324 714 l 126 -9"/><path d="M 328 736 l 96 -7"/>
  </g>
</g>
<g>
  <ellipse cx="1478" cy="668" rx="24" ry="7" fill="#0d0a06" opacity="0.6"/>
  <rect x="1469" y="596" width="18" height="70" rx="3" fill="#bfa87a" opacity="0.5"/>
  <ellipse cx="1478" cy="594" rx="8" ry="13" fill="#ffdca6"/>
  <ellipse cx="1478" cy="586" rx="40" ry="52" fill="url(#candleG)"/>
</g>
<g opacity="0.62">
  <ellipse cx="1350" cy="866" rx="30" ry="8" fill="#100c07"/>
  <path d="M 1336 640 l 14 6 l 14 -6 l 20 210 l -54 0 z" fill="#141110"/>
  <ellipse cx="1350" cy="640" rx="16" ry="6" fill="#2a2622"/>
  <path d="M 1336 648 q -14 60 6 120" fill="none" stroke="#2a2622" stroke-width="3"/>
</g>`;

/* ---------- 前景椅背（压暗，增加纵深） ---------- */
const fg = `
<g fill="#050505" opacity="0.92">
  <path d="M -40 830 L 250 806 L 262 900 L -40 900 Z"/>
  <path d="M 1640 830 L 1350 806 L 1338 900 L 1640 900 Z"/>
</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#080a0e"/>
    <stop offset="40%" stop-color="#14171c"/>
    <stop offset="70%" stop-color="#1b1a16"/>
    <stop offset="100%" stop-color="#0a0908"/>
  </linearGradient>
  <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0f0d0b"/><stop offset="100%" stop-color="#040404"/>
  </linearGradient>
  <linearGradient id="deskG" x1="0.2" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="#7a5a35"/>
    <stop offset="18%" stop-color="#553d24"/>
    <stop offset="62%" stop-color="#2c1f13"/>
    <stop offset="100%" stop-color="#0d0906"/>
  </linearGradient>
  <radialGradient id="deskGlow" cx="46%" cy="24%" r="60%">
    <stop offset="0" stop-color="#e8bf80" stop-opacity="0.30"/>
    <stop offset="100%" stop-color="#e8bf80" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="coneG" cx="50%" cy="0%" r="80%">
    <stop offset="0" stop-color="#ffd79b" stop-opacity="0.20"/>
    <stop offset="46%" stop-color="#ffd79b" stop-opacity="0.07"/>
    <stop offset="100%" stop-color="#ffd79b" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="haloG" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#ffe3b4" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#ffe3b4" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="leak" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#f6d39a" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#f6d39a" stop-opacity="0.50"/>
  </linearGradient>
  <linearGradient id="boardShade" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.04"/>
    <stop offset="55%" stop-color="#000" stop-opacity="0.10"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.46"/>
  </linearGradient>
  <linearGradient id="mapShade" x1="0.1" y1="0" x2="0.9" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.05"/>
    <stop offset="60%" stop-color="#000" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.40"/>
  </linearGradient>
  <linearGradient id="paperShade" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.34"/>
  </linearGradient>
  <radialGradient id="candleG" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#ffce8c" stop-opacity="0.44"/>
    <stop offset="100%" stop-color="#ffce8c" stop-opacity="0"/>
  </radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.86" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.13"/></feComponentTransfer>
  </filter>
  <radialGradient id="vig" cx="50%" cy="44%" r="72%">
    <stop offset="44%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.86"/>
  </radialGradient>
</defs>
${wall}
${win}
${board}
${lamp}
${desk}
${map}
${props}
${fg}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(OUT);
console.log('ok ->', OUT);
