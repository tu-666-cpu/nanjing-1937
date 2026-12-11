import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

// 城墙夜景：雉堞、马道、城门洞、远景火光、低空云
const W = 1600, H = 900;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0a0c11"/>
    <stop offset="34%" stop-color="#14171c"/>
    <stop offset="62%" stop-color="#262229"/>
    <stop offset="82%" stop-color="#3a2f2a"/>
    <stop offset="100%" stop-color="#4a382c"/>
  </linearGradient>
  <radialGradient id="fire1" cx="12%" cy="72%" r="34%">
    <stop offset="0%" stop-color="#c07038" stop-opacity="0.5"/>
    <stop offset="55%" stop-color="#8a4a24" stop-opacity="0.16"/>
    <stop offset="100%" stop-color="#8a4a24" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="fire2" cx="86%" cy="68%" r="26%">
    <stop offset="0%" stop-color="#b86430" stop-opacity="0.38"/>
    <stop offset="100%" stop-color="#b86430" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="wallFace" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#2b2822"/>
    <stop offset="30%" stop-color="#1b1915"/>
    <stop offset="100%" stop-color="#080706"/>
  </linearGradient>
  <linearGradient id="wallTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#221f19"/>
    <stop offset="100%" stop-color="#100e0b"/>
  </linearGradient>
  <linearGradient id="dark1" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#0a0b0d"/><stop offset="100%" stop-color="#020304"/>
  </linearGradient>
  <linearGradient id="moon" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#e8dcc0" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#c8b892" stop-opacity="0.7"/>
  </linearGradient>
  <filter id="blur1"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="blur2"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="blur3"><feGaussianBlur stdDeviation="44"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.13" intercept="0"/></feComponentTransfer>
  </filter>
  <linearGradient id="parapetShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#000" stop-opacity="0.62"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="vig" cx="50%" cy="46%" r="74%">
    <stop offset="52%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.72"/>
  </radialGradient>
</defs>

<!-- 天空 -->
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#fire1)"/>
<rect width="${W}" height="${H}" fill="url(#fire2)"/>

<!-- 星 -->
${Array.from({ length: 46 }, (_, i) => {
  const x = (i * 137.5) % W, y = (i * 53.7) % 260 + 10;
  const r = 0.7 + ((i * 17) % 10) / 14;
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#ded4ba" opacity="${(0.12 + ((i * 29) % 40) / 200).toFixed(2)}"/>`;
}).join('\n')}

<!-- 月 -->
<circle cx="1318" cy="132" r="30" fill="url(#moon)"/>
<circle cx="1318" cy="132" r="76" fill="#e0d4b4" opacity="0.055" filter="url(#blur2)"/>

<!-- 云层 -->
<g filter="url(#blur3)" opacity="0.62">
  <ellipse cx="320" cy="210" rx="520" ry="46" fill="#2a2830"/>
  <ellipse cx="980" cy="164" rx="600" ry="40" fill="#232228"/>
  <ellipse cx="640" cy="272" rx="700" ry="38" fill="#332e32"/>
</g>

<!-- 远景城郭（更暗、更矮） -->
<g opacity="0.5">
  <path d="M0 470 L120 452 L260 462 L400 444 L540 458 L700 442 L860 458 L1010 446 L1170 460 L1330 448 L1470 460 L1600 450 L1600 620 L0 620 Z" fill="#121317"/>
</g>

<!-- 火光点 + 烟柱 -->
<g filter="url(#blur1)" opacity="0.72">
  <ellipse cx="128" cy="452" rx="42" ry="16" fill="#d4823c"/>
  <ellipse cx="1500" cy="440" rx="34" ry="13" fill="#c07030"/>
</g>
<g filter="url(#blur2)" opacity="0.3">
  <ellipse cx="150" cy="380" rx="54" ry="72" fill="#3a3228"/>
  <ellipse cx="162" cy="300" rx="40" ry="58" fill="#2e2822"/>
  <ellipse cx="1490" cy="360" rx="40" ry="60" fill="#332c24"/>
</g>

<!-- ===== 城墙主体 ===== -->
<!-- 墙面 -->
<path d="M0 566 L1600 566 L1600 900 L0 900 Z" fill="url(#wallFace)"/>

<!-- 砖缝：横缝 -->
${Array.from({ length: 9 }, (_, i) => {
  const y = 596 + i * 34;
  return `<line x1="0" y1="${y}" x2="1600" y2="${y}" stroke="#080706" stroke-width="2.4" opacity="0.5"/>`;
}).join('\n')}
<!-- 砖缝：竖缝（错缝） -->
${Array.from({ length: 9 }, (_, row) => {
  const y = 596 + row * 34;
  const off = row % 2 === 0 ? 0 : 41;
  return Array.from({ length: 20 }, (_, i) => {
    const x = off + i * 82;
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 34}" stroke="#080706" stroke-width="2" opacity="0.42"/>`;
  }).join('');
}).join('\n')}

<!-- 马道与雉堞之间的阴影 -->
<rect x="0" y="496" width="1600" height="74" fill="url(#parapetShade)"/>

<!-- 墙面受光：左上方一点冷光，近地面沉入黑 -->
<rect x="0" y="566" width="1600" height="334" fill="url(#wallFace)" opacity="0.34"/>
<rect x="0" y="566" width="1600" height="90" fill="#8a806c" opacity="0.03"/>

<!-- ===== 马道（墙顶平台） ===== -->
<path d="M0 496 L1600 496 L1600 566 L0 566 Z" fill="url(#wallTop)"/>
<line x1="0" y1="566" x2="1600" y2="566" stroke="#0b0a08" stroke-width="3" opacity="0.6"/>

<!-- ===== 雉堞 ===== -->
${Array.from({ length: 20 }, (_, i) => {
  const x = i * 82;
  return `<g>
    <rect x="${x + 6}" y="438" width="58" height="60" fill="url(#wallTop)"/>
    <rect x="${x + 6}" y="438" width="58" height="6" fill="#4b4639" opacity="0.22"/>
    <rect x="${x + 6}" y="438" width="58" height="60" fill="none" stroke="#0b0a08" stroke-width="1.6" opacity="0.5"/>
  </g>`;
}).join('\n')}

<!-- 城垛上的两个哨兵剪影 -->
<g fill="#07080a">
  <ellipse cx="726" cy="424" rx="8" ry="9"/>
  <path d="M718 432 h16 l3 22 h-22 Z"/>
  <path d="M722 416 h8 l-4 -6 Z"/>
  <ellipse cx="826" cy="424" rx="8" ry="9"/>
  <path d="M818 432 h16 l3 22 h-22 Z"/>
  <path d="M822 416 h8 l-4 -6 Z"/>
</g>

<!-- ===== 城门洞 ===== -->
<!-- 门洞外框（拱） -->
<path d="M620 900 L620 700 C620 606 700 566 800 566 C900 566 980 606 980 700 L980 900 Z" fill="url(#dark1)"/>
<!-- 拱券砖 -->
<path d="M620 900 L620 700 C620 606 700 566 800 566 C900 566 980 606 980 700 L980 900"
  fill="none" stroke="#5a5446" stroke-width="9" opacity="0.55"/>
<path d="M604 900 L604 700 C604 592 696 548 800 548 C904 548 996 592 996 700 L996 900"
  fill="none" stroke="#38332a" stroke-width="7" opacity="0.5"/>
<!-- 门洞内的极暗（保留一点点暖光从里透出） -->
<ellipse cx="800" cy="760" rx="86" ry="60" fill="#2a1f16" opacity="0.5" filter="url(#blur2)"/>

<!-- 门前的斜坡与石阶 -->
<path d="M520 900 L620 872 L980 872 L1080 900 Z" fill="#211e19"/>
<path d="M520 900 L620 872" stroke="#4a4438" stroke-width="2" opacity="0.4"/>
<path d="M1080 900 L980 872" stroke="#4a4438" stroke-width="2" opacity="0.4"/>

<!-- 墙根的暗影 -->
<rect x="0" y="852" width="1600" height="48" fill="#000" opacity="0.42" filter="url(#blur1)"/>

<!-- 颗粒与暗角 -->
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

writeFileSync('D:/金陵1937：最后八天/_toolchain/img/_wall.svg', svg);
await sharp(Buffer.from(svg)).jpeg({ quality: 88, chromaSubsampling: '4:4:4' }).toFile('D:/金陵1937：最后八天/game/background/wall.jpg');
console.log('ok wall.jpg');
