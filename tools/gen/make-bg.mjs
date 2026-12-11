// 生成《金陵1937》八张背景（SVG 手工构图 -> JPG）
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const W = 1600, H = 900;
const OUT = process.argv[2] || '.';
mkdirSync(OUT, { recursive: true });

const grain = `
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.16" intercept="0"/></feComponentTransfer>
  </filter>
  <filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="soft2"><feGaussianBlur stdDeviation="42"/></filter>
  <filter id="soft3"><feGaussianBlur stdDeviation="6"/></filter>`;

const vignette = `
  <radialGradient id="vig" cx="50%" cy="48%" r="72%">
    <stop offset="55%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.62"/>
  </radialGradient>`;

const wrap = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${grain}${vignette}${defs}</defs>
${body}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.55" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

/* 1. 标题：阴云 + 城墙剪影 + 长江 + 黑烟 */
const bgTitle = (() => {
  const defs = `
  <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1b1f26"/><stop offset="42%" stop-color="#3a3b3c"/>
    <stop offset="68%" stop-color="#5d5347"/><stop offset="100%" stop-color="#8a7a62"/>
  </linearGradient>
  <linearGradient id="river1" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8d8a80"/><stop offset="100%" stop-color="#4a4a48"/>
  </linearGradient>
  <linearGradient id="city1" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1a1a1c"/><stop offset="100%" stop-color="#0b0b0c"/>
  </linearGradient>`;
  let towers = '';
  for (let i = 0; i < 40; i++) {
    const x = i * 40 + (i % 3) * 6;
    const h = 18 + ((i * 37) % 46);
    towers += `<rect x="${x}" y="${600 - h}" width="${14 + (i % 4) * 5}" height="${h}" fill="#141416" opacity="0.9"/>`;
  }
  const smoke = (x, y, s, o) => `<g filter="url(#soft)" opacity="${o}">
    <ellipse cx="${x}" cy="${y}" rx="${60 * s}" ry="${26 * s}" fill="#2a2724"/>
    <ellipse cx="${x + 26 * s}" cy="${y - 46 * s}" rx="${44 * s}" ry="${20 * s}" fill="#332f2a"/>
    <ellipse cx="${x + 48 * s}" cy="${y - 92 * s}" rx="${30 * s}" ry="${15 * s}" fill="#3a3630" opacity="0.8"/></g>`;
  const clouds = `
    <g filter="url(#soft2)" opacity="0.85">
      <ellipse cx="300" cy="120" rx="440" ry="90" fill="#4b4a48"/>
      <ellipse cx="1050" cy="80" rx="520" ry="80" fill="#3f3e3c"/>
      <ellipse cx="760" cy="210" rx="600" ry="70" fill="#5a5449" opacity="0.8"/>
      <ellipse cx="1300" cy="250" rx="380" ry="60" fill="#635a4a" opacity="0.7"/>
    </g>`;
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky1)"/>
  ${clouds}
  <rect x="0" y="470" width="${W}" height="120" fill="url(#river1)" opacity="0.85"/>
  <g opacity="0.5">${Array.from({ length: 26 }, (_, i) =>
    `<rect x="${(i * 61) % W}" y="${490 + (i * 13) % 80}" width="${40 + (i % 5) * 30}" height="2" fill="#c8c3b4" opacity="0.35"/>`).join('')}</g>
  ${towers}
  <rect x="0" y="592" width="${W}" height="16" fill="#0d0d0e"/>
  <path d="M0 600 L0 520 L120 520 L120 500 L200 500 L200 520 L340 520 L340 490 L430 490 L430 520 L620 520 L620 505 L700 505 L700 520 L900 520 L900 486 L990 486 L990 520 L1180 520 L1180 502 L1270 502 L1270 520 L1440 520 L1440 495 L1520 495 L1520 520 L${W} 520 L${W} 640 L0 640 Z"
        fill="url(#city1)"/>
  <rect x="0" y="600" width="${W}" height="300" fill="#0a0a0b"/>
  <g opacity="0.5">${Array.from({ length: 22 }, (_, i) =>
    `<rect x="${(i * 97) % W}" y="${620 + (i * 41) % 240}" width="${70 + (i % 6) * 40}" height="1.5" fill="#2e2a26" opacity="0.6"/>`).join('')}</g>
  ${smoke(240, 470, 1.5, 0.85)}
  ${smoke(1080, 500, 1.2, 0.7)}
  ${smoke(760, 520, 0.8, 0.5)}
  <rect x="0" y="0" width="${W}" height="${H}" fill="#0a0d12" opacity="0.18"/>`;
  return wrap(defs, body);
})();

/* 2. 作战室：暖黄灯 + 地图桌 */
const bgOps = (() => {
  const defs = `
  <radialGradient id="lamp2" cx="50%" cy="46%" r="55%">
    <stop offset="0" stop-color="#e8c98a" stop-opacity="0.95"/>
    <stop offset="40%" stop-color="#a8874e" stop-opacity="0.5"/>
    <stop offset="100%" stop-color="#a8874e" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="wall2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0c1017"/><stop offset="100%" stop-color="#141a22"/>
  </linearGradient>
  <linearGradient id="table2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6b5334"/><stop offset="100%" stop-color="#2a1f14"/>
  </linearGradient>
  <linearGradient id="paper2" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#d8c9a4"/><stop offset="100%" stop-color="#a89madd"/>
  </linearGradient>`;
  const grid = Array.from({ length: 9 }, (_, i) =>
    `<line x1="0" y1="${560 + i * 40}" x2="${W}" y2="${560 + i * 40}" stroke="#3a2c1c" stroke-width="1" opacity="${0.5 - i * 0.04}"/>`).join('');
  const body = `
  <rect width="${W}" height="${H}" fill="url(#wall2)"/>
  <g opacity="0.55">
    <rect x="120" y="120" width="300" height="200" fill="#1b232c" stroke="#2b3540" stroke-width="2"/>
    ${Array.from({ length: 6 }, (_, i) => `<line x1="130" y1="${160 + i * 26}" x2="${410 - (i % 3) * 40}" y2="${160 + i * 26}" stroke="#39434e" stroke-width="1.5"/>`).join('')}
    <rect x="1180" y="130" width="260" height="170" fill="#1b232c" stroke="#2b3540" stroke-width="2"/>
    <circle cx="1310" cy="215" r="62" fill="none" stroke="#39434e" stroke-width="2"/>
  </g>
  <circle cx="1310" cy="215" r="70" fill="none" stroke="#4a5058" stroke-width="3" opacity="0.7"/>
  <ellipse cx="800" cy="520" rx="900" ry="420" fill="url(#lamp2)"/>
  <path d="M180 620 L1420 620 L1600 900 L0 900 Z" fill="url(#table2)"/>
  ${grid}
  <g transform="translate(430,600) rotate(-7)">
    <rect x="0" y="0" width="740" height="300" fill="#cbb98f" opacity="0.92"/>
    <rect x="0" y="0" width="740" height="300" fill="none" stroke="#8a7550" stroke-width="3"/>
    ${Array.from({ length: 7 }, (_, i) => `<line x1="${60 + i * 100}" y1="10" x2="${60 + i * 100}" y2="290" stroke="#9a8760" stroke-width="1" opacity="0.7"/>`).join('')}
    ${Array.from({ length: 4 }, (_, i) => `<line x1="10" y1="${50 + i * 70}" x2="730" y2="${50 + i * 70}" stroke="#9a8760" stroke-width="1" opacity="0.7"/>`).join('')}
    <path d="M70 220 Q200 190 300 230 T520 200" fill="none" stroke="#8f3a2a" stroke-width="4" stroke-dasharray="14 10"/>
    <path d="M120 120 L260 160 L200 240" fill="none" stroke="#2f4f7a" stroke-width="4"/>
    <circle cx="430" cy="150" r="16" fill="none" stroke="#8f3a2a" stroke-width="3"/>
    <circle cx="590" cy="210" r="11" fill="#2f4f7a" opacity="0.8"/>
  </g>
  <g transform="translate(1240,700)">
    <ellipse cx="0" cy="0" rx="46" ry="16" fill="#d9d3c2" opacity="0.9"/>
    <rect x="-30" y="-46" width="60" height="46" rx="6" fill="#c8c2b1" opacity="0.9"/>
  </g>
  <g transform="translate(300,760) rotate(12)"><rect x="0" y="0" width="120" height="9" fill="#8f3a2a"/></g>
  <g transform="translate(330,790) rotate(8)"><rect x="0" y="0" width="120" height="9" fill="#2f4f7a"/></g>
  <g filter="url(#soft2)" opacity="0.5"><ellipse cx="800" cy="160" rx="420" ry="120" fill="#c9a25f"/></g>`;
  return wrap(defs, body);
})();

/* 3. 城墙 */
const bgWall = (() => {
  const defs = `
  <linearGradient id="sky3" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#242b33"/><stop offset="55%" stop-color="#5b4d3f"/>
    <stop offset="78%" stop-color="#a1744a"/><stop offset="100%" stop-color="#7a5636"/>
  </linearGradient>
  <linearGradient id="brick3" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6d6257"/><stop offset="100%" stop-color="#332e28"/>
  </linearGradient>`;
  let bricks = '';
  for (let r = 0; r < 22; r++) {
    for (let c = 0; c < 26; c++) {
      const x = c * 64 + (r % 2 ? 32 : 0) - 40;
      const y = 300 + r * 28;
      const tone = 58 + ((r * 13 + c * 7) % 26);
      bricks += `<rect x="${x}" y="${y}" width="60" height="25" fill="rgb(${tone + 22},${tone + 14},${tone + 4})" opacity="0.55"/>`;
    }
  }
  const smoke = `<g filter="url(#soft)" opacity="0.6">
    <ellipse cx="1360" cy="300" rx="180" ry="60" fill="#2a2724"/>
    <ellipse cx="1420" cy="230" rx="120" ry="44" fill="#332f2a"/></g>`;
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky3)"/>
  <g filter="url(#soft2)" opacity="0.8">
    <ellipse cx="400" cy="150" rx="520" ry="80" fill="#4b4a48"/>
    <ellipse cx="1100" cy="120" rx="480" ry="70" fill="#42403c"/>
  </g>
  ${smoke}
  <rect x="0" y="300" width="${W}" height="600" fill="url(#brick3)"/>
  ${bricks}
  <rect x="0" y="300" width="${W}" height="18" fill="#4a423a"/>
  <g>
    ${Array.from({ length: 22 }, (_, i) =>
      `<rect x="${i * 76}" y="252" width="44" height="52" fill="#6a6055" opacity="0.9"/>`).join('')}
  </g>
  <path d="M520 900 L520 380 Q800 300 1080 380 L1080 900 Z" fill="#100f0e"/>
  <path d="M520 900 L520 380 Q800 300 1080 380 L1080 900" fill="none" stroke="#7d7265" stroke-width="10" opacity="0.8"/>
  <g opacity="0.9">
    <ellipse cx="600" cy="360" rx="60" ry="20" fill="#4a4338"/>
    <ellipse cx="660" cy="345" rx="52" ry="18" fill="#544a3d"/>
    <ellipse cx="990" cy="362" rx="66" ry="22" fill="#4a4338"/>
    <ellipse cx="930" cy="348" rx="48" ry="17" fill="#544a3d"/>
  </g>
  <g fill="#1a1815" opacity="0.95">
    <ellipse cx="758" cy="296" rx="9" ry="13"/><rect x="752" y="306" width="12" height="26" rx="3"/>
    <ellipse cx="838" cy="300" rx="9" ry="13"/><rect x="832" y="310" width="12" height="26" rx="3"/>
  </g>
  <rect x="0" y="0" width="${W}" height="${H}" fill="#12161c" opacity="0.12"/>`;
  return wrap(defs, body);
})();

/* 4. 下关江边夜 */
const bgRiver = (() => {
  const defs = `
  <linearGradient id="sky4" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#070a10"/><stop offset="60%" stop-color="#111a26"/>
    <stop offset="100%" stop-color="#1b2430"/>
  </linearGradient>
  <linearGradient id="water4" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1b2836"/><stop offset="100%" stop-color="#080b10"/>
  </linearGradient>
  <radialGradient id="lamp4" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#f0c781" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#f0c781" stop-opacity="0"/></radialGradient>`;
  const ripples = Array.from({ length: 60 }, (_, i) => {
    const y = 470 + (i * 7.3) % 400;
    const x = (i * 137) % W;
    const w = 30 + ((i * 29) % 160);
    return `<rect x="${x}" y="${y}" width="${w}" height="1.6" fill="#9fb0be" opacity="${0.05 + ((i % 5) * 0.04)}"/>`;
  }).join('');
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky4)"/>
  <g opacity="0.5">${Array.from({ length: 90 }, (_, i) => {
    const x = (i * 197) % W, y = 20 + (i * 53) % 300;
    return `<circle cx="${x}" cy="${y}" r="${0.8 + (i % 3) * 0.5}" fill="#cfd8e0" opacity="${0.15 + (i % 4) * 0.12}"/>`;
  }).join('')}</g>
  <rect x="0" y="440" width="${W}" height="460" fill="url(#water4)"/>
  ${ripples}
  <g opacity="0.95">
    <path d="M600 440 L680 440 L720 500 L560 500 Z" fill="#0b0e12"/>
    <rect x="620" y="360" width="8" height="90" fill="#0b0e12"/>
    <path d="M624 366 L624 430" stroke="#0b0e12" stroke-width="3"/>
    <path d="M560 500 Q640 470 720 500" stroke="#2b3541" stroke-width="3" fill="none"/>
  </g>
  <g opacity="0.85">
    <path d="M900 452 L960 452 L990 498 L870 498 Z" fill="#0d1116"/>
    <rect x="922" y="400" width="6" height="56" fill="#0d1116"/>
  </g>
  <g>
    <circle cx="300" cy="430" r="120" fill="url(#lamp4)" opacity="0.5"/>
    <circle cx="300" cy="430" r="4" fill="#ffd9a0"/>
    <circle cx="1180" cy="424" r="150" fill="url(#lamp4)" opacity="0.35"/>
    <circle cx="1180" cy="424" r="3" fill="#ffd9a0"/>
    <rect x="1160" y="426" width="40" height="2" fill="#c8955a" opacity="0.5"/>
    <rect x="286" y="432" width="30" height="2" fill="#c8955a" opacity="0.5"/>
  </g>
  <g filter="url(#soft)" opacity="0.65">
    <ellipse cx="990" cy="436" rx="70" ry="10" fill="#3a4654"/>
  </g>
  <path d="M0 520 Q200 500 300 530 Q420 560 520 900 L0 900 Z" fill="#0a0c10" opacity="0.95"/>
  <g opacity="0.7">${Array.from({ length: 30 }, (_, i) => {
    const x = 20 + (i * 23) % 480;
    const h = 40 + (i * 31) % 120;
    return `<rect x="${x}" y="${700 - h}" width="3" height="${h}" fill="#1c2019" transform="rotate(${(i % 7) - 3} ${x} 700)"/>`;
  }).join('')}</g>
  <g fill="#171a20">
    <rect x="700" y="640" width="70" height="46" rx="3"/>
    <rect x="780" y="652" width="54" height="34" rx="2"/>
    <circle cx="710" cy="694" r="14" fill="#0d0f13"/>
  </g>`;
  return wrap(defs, body);
})();

/* 5. 城防地图（做旧纸） */
const bgMap = (() => {
  const defs = `
  <radialGradient id="paper" cx="48%" cy="44%" r="72%">
    <stop offset="0" stop-color="#e3d2ab"/><stop offset="70%" stop-color="#cdb98e"/>
    <stop offset="100%" stop-color="#a58d63"/>
  </radialGradient>`;
  const body = `
  <rect width="${W}" height="${H}" fill="url(#paper)"/>
  <g opacity="0.35" stroke="#8b7448" stroke-width="1.4" fill="none">
    <path d="M120 120 Q520 90 760 150 T1500 130"/>
    <path d="M100 300 Q400 320 700 280 T1520 300"/>
    <path d="M120 500 Q500 520 800 470 T1540 500"/>
    <path d="M140 700 Q460 730 780 690 T1520 710"/>
  </g>
  <g stroke="#5c4526" stroke-width="3" fill="none" opacity="0.85">
    <path d="M430 200 L430 760 L1120 760 L1120 200 Z"/>
    <path d="M430 620 L1120 620"/>
    <path d="M760 200 L760 760"/>
  </g>
  <path d="M120 250 Q300 300 380 560" stroke="#2f5f8a" stroke-width="7" fill="none" opacity="0.7"/>
  <path d="M0 210 Q220 240 380 560 Q420 640 430 760" stroke="#2f5f8a" stroke-width="12" fill="none" opacity="0.45"/>
  <rect x="0" y="150" width="${W}" height="46" fill="#2f5f8a" opacity="0.22"/>
  <g stroke="#9c2f22" stroke-width="4" fill="none" opacity="0.85">
    <path d="M1330 260 L1230 380 L1330 500" stroke-dasharray="18 12"/>
    <path d="M1380 300 L1290 400 L1390 520" stroke-dasharray="18 12"/>
    <path d="M1140 300 Q1080 380 1150 470"/>
  </g>
  <g fill="#9c2f22" opacity="0.9">
    <circle cx="1350" cy="250" r="13"/><circle cx="1400" cy="290" r="10"/>
    <circle cx="1200" cy="360" r="12"/><circle cx="1240" cy="470" r="9"/>
  </g>
  <g fill="#2f5f8a" opacity="0.9">
    <rect x="600" y="420" width="18" height="18" transform="rotate(12 609 429)"/>
    <rect x="680" y="380" width="18" height="18" transform="rotate(-8 689 389)"/>
    <rect x="560" y="500" width="18" height="18"/>
  </g>
  <g stroke="#4a3a22" stroke-width="2" opacity="0.55" fill="none">
    ${Array.from({ length: 14 }, (_, i) => `<line x1="${180 + i * 92}" y1="820" x2="${200 + i * 92}" y2="860"/>`).join('')}
  </g>
  <g stroke="#5c4526" stroke-width="2" opacity="0.5" fill="none">
    <path d="M1440 640 q60 40 30 100" /><path d="M1470 660 q40 30 10 80"/>
  </g>
  <g opacity="0.4" stroke="#7a5f33" stroke-width="1">
    ${Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${60 + i * 96}" x2="${W}" y2="${60 + i * 96}"/>`).join('')}
  </g>`;
  return wrap(defs, body);
})();

/* 6. 城内街道 + 人潮背影 */
const bgStreet = (() => {
  const defs = `
  <linearGradient id="sky6" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b9b6ae"/><stop offset="60%" stop-color="#9b978e"/>
    <stop offset="100%" stop-color="#6f6b63"/>
  </linearGradient>
  <linearGradient id="road6" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#5d5a53"/><stop offset="100%" stop-color="#2f2d29"/>
  </linearGradient>
  <filter id="fog6"><feGaussianBlur stdDeviation="26"/></filter>`;
  const people = Array.from({ length: 26 }, (_, i) => {
    const cx = 500 + (i * 47) % 620;
    const cy = 610 + ((i * 61) % 150);
    const s = 0.5 + ((i * 17) % 10) / 10;
    return `<g opacity="${0.35 + (i % 4) * 0.1}" transform="translate(${cx},${cy}) scale(${s})">
      <ellipse cx="0" cy="-34" rx="7" ry="8.5" fill="#2b2925"/>
      <path d="M-8 -26 q8 -6 16 0 l3 30 q-11 5 -22 0 Z" fill="#33302b"/>
      <rect x="-6" y="2" width="5" height="18" fill="#26241f"/><rect x="1" y="2" width="5" height="18" fill="#26241f"/></g>`;
  }).join('');
  const branch = (x, y, len, ang, depth) => {
    if (depth === 0) return '';
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    return `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="#3c3a34" stroke-width="${depth * 1.4}" stroke-linecap="round"/>
      ${branch(x2, y2, len * 0.66, ang - 0.52, depth - 1)}${branch(x2, y2, len * 0.62, ang + 0.48, depth - 1)}`;
  };
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky6)"/>
  <path d="M0 0 L0 900 L520 900 L640 470 L700 470 L980 900 L${W} 900 L${W} 0 Z" fill="#6c675e" opacity="0.15"/>
  <g>
    <path d="M0 120 L470 380 L470 900 L0 900 Z" fill="#585349"/>
    <path d="M${W} 120 L1000 380 L1000 900 L${W} 900 Z" fill="#514c43"/>
    <g fill="#3f3b33" opacity="0.8">
      ${Array.from({ length: 7 }, (_, i) => `<rect x="${30 + i * 62}" y="${430 + i * 26}" width="34" height="60" opacity="0.5"/>`).join('')}
      ${Array.from({ length: 7 }, (_, i) => `<rect x="${1120 + i * 62}" y="${440 + i * 24}" width="34" height="60" opacity="0.5"/>`).join('')}
    </g>
    <path d="M0 100 L470 372 L470 400 L0 140 Z" fill="#6d6759"/>
    <path d="M${W} 100 L1000 372 L1000 400 L${W} 140 Z" fill="#635d51"/>
  </g>
  <rect x="470" y="470" width="560" height="430" fill="url(#road6)" opacity="0.9"/>
  <path d="M0 900 L470 470 L1000 470 L${W} 900 Z" fill="url(#road6)"/>
  <g opacity="0.55">${Array.from({ length: 18 }, (_, i) =>
    `<rect x="${(i * 113) % W}" y="${640 + (i * 47) % 240}" width="${60 + (i % 5) * 50}" height="3" fill="#8d897e" opacity="0.25"/>`).join('')}</g>
  <g stroke="#3c3a34" stroke-width="2" fill="none" opacity="0.95">
    ${branch(150, 900, 150, -1.45, 5)}
    ${branch(1420, 900, 160, -1.68, 5)}
  </g>
  <g filter="url(#fog6)" opacity="0.6"><rect x="300" y="420" width="1000" height="260" fill="#b5b1a7"/></g>
  ${people}
  <rect width="${W}" height="${H}" fill="#8e8a80" opacity="0.1"/>`;
  return wrap(defs, body);
})();

/* 7. 紫金山 / 雨花台山岗 */
const bgHills = (() => {
  const defs = `
  <linearGradient id="sky7" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#7e8a90"/><stop offset="55%" stop-color="#a9b0ae"/>
    <stop offset="100%" stop-color="#c6c6bb"/>
  </linearGradient>`;
  const ridge = (pts, fill, op) => `<path d="${pts}" fill="${fill}" opacity="${op}"/>`;
  const trenches = Array.from({ length: 16 }, (_, i) =>
    `<path d="M${180 + i * 78} ${470 + (i % 4) * 9} q26 -8 52 0" stroke="#4a4f45" stroke-width="3" fill="none" opacity="0.7"/>`).join('');
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky7)"/>
  <g filter="url(#soft2)" opacity="0.7">
    <ellipse cx="500" cy="200" rx="620" ry="90" fill="#c9ccc6"/>
    <ellipse cx="1200" cy="170" rx="500" ry="70" fill="#cdd0c9"/>
  </g>
  ${ridge('M0 520 L220 430 L380 470 L560 380 L760 460 L980 400 L1180 470 L1400 410 L1600 480 L1600 900 L0 900 Z', '#8b968f', 0.55)}
  ${ridge('M0 620 L260 520 L480 570 L700 490 L940 560 L1180 505 L1420 570 L1600 520 L1600 900 L0 900 Z', '#6e7a71', 0.8)}
  ${ridge('M0 730 L300 640 L560 690 L820 610 L1080 680 L1340 630 L1600 690 L1600 900 L0 900 Z', '#4a5349', 0.92)}
  ${ridge('M0 900 L0 800 Q400 730 800 790 T1600 780 L1600 900 Z', '#2f352d', 1)}
  <g opacity="0.9">${trenches}</g>
  <g opacity="0.8">${Array.from({ length: 26 }, (_, i) => {
    const x = 120 + (i * 137) % 1400, y = 640 + (i * 53) % 120;
    return `<path d="M${x} ${y} l4 -22 l4 22 Z" fill="#28301f" opacity="0.75"/>`;
  }).join('')}</g>
  <g filter="url(#soft)" opacity="0.5">
    <ellipse cx="1420" cy="430" rx="80" ry="24" fill="#5a5f58"/>
    <ellipse cx="1460" cy="380" rx="52" ry="18" fill="#646862"/>
  </g>
  <rect width="${W}" height="${H}" fill="#3b4a52" opacity="0.1"/>`;
  return wrap(defs, body);
})();

/* 8. 纪念：残墙 + 白菊 + 蜡烛 */
const bgMemorial = (() => {
  const defs = `
  <linearGradient id="sky8" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#d8d9d3"/><stop offset="60%" stop-color="#c3c4bd"/>
    <stop offset="100%" stop-color="#9fa099"/>
  </linearGradient>
  <radialGradient id="candle8" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#ffd28f" stop-opacity="0.85"/>
    <stop offset="100%" stop-color="#ffd28f" stop-opacity="0"/></radialGradient>`;
  let bricks = '';
  for (let r = 0; r < 9; r++) for (let c = 0; c < 14; c++) {
    const x = 250 + c * 76 + (r % 2 ? 38 : 0);
    const y = 360 + r * 30;
    const t = 196 + ((r * 11 + c * 5) % 24);
    bricks += `<rect x="${x}" y="${y}" width="72" height="27" fill="rgb(${t},${t - 3},${t - 12})" opacity="0.85"/>`;
  }
  const petals = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return `<ellipse cx="${640 + Math.cos(a) * 13}" cy="${690 + Math.sin(a) * 9}" rx="7" ry="11" fill="#f4f2ea" transform="rotate(${(a * 180) / Math.PI} ${640 + Math.cos(a) * 13} ${690 + Math.sin(a) * 9})"/>`;
  }).join('');
  const body = `
  <rect width="${W}" height="${H}" fill="url(#sky8)"/>
  <g filter="url(#soft2)" opacity="0.6"><ellipse cx="700" cy="140" rx="700" ry="100" fill="#e8e9e3"/></g>
  <path d="M180 900 L180 330 Q700 250 1180 340 L1180 900 Z" fill="rgb(206,205,196)"/>
  ${bricks}
  <path d="M180 330 Q700 250 1180 340 L1180 366 Q700 276 180 356 Z" fill="rgb(168,167,158)"/>
  <path d="M980 900 L980 470 L1050 470 L1050 420 L1120 420 L1120 900 Z" fill="rgb(190,189,180)" opacity="0.7"/>
  <path d="M300 900 L300 620 L370 620 L370 580 L430 580 L430 900 Z" fill="rgb(192,191,182)" opacity="0.55"/>
  <rect x="0" y="860" width="${W}" height="60" fill="#8f9089"/>
  <g>
    <circle cx="760" cy="812" r="120" fill="url(#candle8)"/>
    <rect x="748" y="800" width="22" height="52" rx="3" fill="#efe9d8"/>
    <path d="M759 790 q6 -12 0 -22 q-9 12 0 22 Z" fill="#f2b45c"/>
    <ellipse cx="759" cy="792" rx="5" ry="9" fill="#ffe0a0"/>
  </g>
  <g>
    ${petals}
    <ellipse cx="640" cy="690" rx="11" ry="8" fill="#e8dfa8"/>
    <path d="M640 700 q-6 40 4 70" stroke="#6b7a55" stroke-width="3" fill="none"/>
    <path d="M640 728 q-22 -10 -30 -30" stroke="#6b7a55" stroke-width="2.5" fill="none"/>
    <path d="M640 742 q24 -12 30 -34" stroke="#6b7a55" stroke-width="2.5" fill="none"/>
  </g>
  <g fill="rgb(232,231,222)" opacity="0.9">
    <rect x="450" y="760" width="150" height="86" rx="4"/>
    <rect x="450" y="760" width="150" height="86" rx="4" fill="none" stroke="rgb(190,189,180)" stroke-width="3"/>
  </g>
  <rect width="${W}" height="${H}" fill="#b9beb8" opacity="0.12"/>`;
  return wrap(defs, body);
})();

const scenes = {
  'title.jpg': bgTitle,
  'ops_room.jpg': bgOps,
  'wall.jpg': bgWall,
  'river.jpg': bgRiver,
  'map.jpg': bgMap,
  'street.jpg': bgStreet,
  'hills.jpg': bgHills,
  'memorial.jpg': bgMemorial,
};

for (const [name, svg] of Object.entries(scenes)) {
  const buf = Buffer.from(svg);
  await sharp(buf, { density: 96 }).jpeg({ quality: 86, chromaSubsampling: '4:4:4' }).toFile(resolve(OUT, name));
  console.log('ok', name);
}
