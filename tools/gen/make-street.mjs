// 南京街巷夜：店铺门板 / 电线杆 / 逃难人群剪影 / 远处火光
import sharp from 'sharp';

const W = 1600, H = 900;
const OUT = 'D:/金陵1937：最后八天/game/background/street.jpg';

function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const R = rnd(19371212);

/* ---------- 两侧店铺立面 ---------- */
function facade(side) {
  const x0 = side === 'L' ? -40 : W - 420;
  const w = 460;
  const doors = [];
  for (let i = 0; i < 5; i++) {
    const dx = x0 + 30 + i * 84;
    doors.push(`<rect x="${dx}" y="470" width="58" height="210" fill="#080705" opacity="0.96"/>`);
    doors.push(`<rect x="${dx}" y="470" width="58" height="5" fill="#241b13" opacity="0.55"/>`);
  }
  const windows = Array.from({ length: 3 }, (_, i) =>
    `<rect x="${x0 + 56 + i * 118}" y="296" width="64" height="86" fill="#0b0907" opacity="0.94"/>
     <rect x="${x0 + 56 + i * 118}" y="296" width="64" height="86" fill="none" stroke="#1d160f" stroke-width="3"/>`).join('');
  return `<g>
    <rect x="${x0}" y="236" width="${w}" height="450" fill="url(#facadeG)"/>
    ${windows}
    ${doors.join('')}
    <rect x="${x0 - 20}" y="230" width="${w + 40}" height="18" fill="#0a0806"/>
    <rect x="${x0 - 20}" y="230" width="${w + 40}" height="3" fill="#231a12" opacity="0.6"/>
  </g>`;
}

/* ---------- 路面 ---------- */
const road = `
<rect y="640" width="${W}" height="260" fill="url(#roadG)"/>
<rect y="632" width="${W}" height="10" fill="#131009"/>
<g opacity="0.42">
  ${Array.from({ length: 6 }, (_, i) => `<rect x="0" y="${692 + i * 38}" width="${W}" height="2" fill="#000"/>`).join('')}
</g>`;

/* ---------- 电线杆与线 ---------- */
const poles = [230, 1180].map(x => `
<g>
  <rect x="${x - 7}" y="150" width="14" height="520" fill="#070605"/>
  <rect x="${x - 60}" y="226" width="120" height="9" fill="#070605"/>
  <rect x="${x - 44}" y="270" width="88" height="7" fill="#070605"/>
</g>`).join('');
const wires = `
<g stroke="#070605" stroke-width="2.4" fill="none" opacity="0.8">
  <path d="M 230 230 Q 705 298 1180 230"/>
  <path d="M 230 238 Q 705 310 1180 238"/>
  <path d="M 230 274 Q 705 334 1180 274"/>
</g>`;

/* ---------- 逃难人群（逆光剪影 + 暖色轮廓，不刻画五官） ---------- */
function bodyPaths(x, y, h, lean) {
  const headR = h * 0.072;
  const shY = y - h + headR * 2.2;
  const hipY = y - h * 0.44;
  const lx = x + lean * 0.6;
  const f = (n) => n.toFixed(1);
  const head = { cx: lx + lean * 0.25, cy: y - h + headR, rx: headR, ry: headR * 1.05 };
  const p = [];
  p.push(`M ${f(lx - headR * 1.12)} ${f(y - h + headR * 1.55)}
    Q ${f(lx)} ${f(y - h + headR * 0.86)} ${f(lx + headR * 1.12)} ${f(y - h + headR * 1.55)}
    L ${f(lx + headR * 1.3)} ${f(shY + h * 0.07)}
    L ${f(lx - headR * 1.3)} ${f(shY + h * 0.07)} Z`);
  p.push(`M ${f(lx - headR * 2.15)} ${f(shY + h * 0.03)}
    L ${f(lx + headR * 2.15)} ${f(shY + h * 0.03)}
    L ${f(lx + headR * 1.75 + lean * 0.3)} ${f(hipY)}
    L ${f(lx - headR * 1.75 + lean * 0.3)} ${f(hipY)} Z`);
  p.push(`M ${f(lx - headR * 1.5)} ${f(hipY)} L ${f(lx - headR * 0.45)} ${f(y)}
    L ${f(lx + headR * 0.35)} ${f(y)} L ${f(lx + headR * 0.15)} ${f(hipY)} Z`);
  p.push(`M ${f(lx + headR * 0.4)} ${f(hipY)} L ${f(lx + headR * 1.15)} ${f(y)}
    L ${f(lx + headR * 2.05)} ${f(y)} L ${f(lx + headR * 1.5)} ${f(hipY)} Z`);
  return { head, p };
}

function walker(x, y, h, lean, op) {
  const { head, p } = bodyPaths(x, y, h, lean);
  return `<g opacity="${op}">
    <ellipse cx="${head.cx.toFixed(1)}" cy="${head.cy.toFixed(1)}" rx="${head.rx.toFixed(1)}" ry="${head.ry.toFixed(1)}"
      fill="none" stroke="#e59a45" stroke-width="3" filter="url(#rimBlur)" opacity="0.55"/>
    ${p.map(d => `<path d="${d}" fill="none" stroke="#e59a45" stroke-width="3" filter="url(#rimBlur)" opacity="0.5"/>`).join('')}
    <ellipse cx="${head.cx.toFixed(1)}" cy="${head.cy.toFixed(1)}" rx="${head.rx.toFixed(1)}" ry="${head.ry.toFixed(1)}" fill="#040404"/>
    ${p.map(d => `<path d="${d}" fill="#040404"/>`).join('')}
  </g>`;
}

/* 抱小孩的身影（蹲坐，靠墙） */
function sitter(x, y, h, op) {
  const d1 = `M ${(x - h * 0.17).toFixed(1)} ${(y - h * 0.6).toFixed(1)}
      Q ${x} ${(y - h * 0.66).toFixed(1)} ${(x + h * 0.17).toFixed(1)} ${(y - h * 0.6).toFixed(1)}
      L ${(x + h * 0.22).toFixed(1)} ${y} L ${(x - h * 0.22).toFixed(1)} ${y} Z`;
  return `<g opacity="${op}">
    <path d="${d1}" fill="none" stroke="#e59a45" stroke-width="3" filter="url(#rimBlur)" opacity="0.45"/>
    <ellipse cx="${x}" cy="${(y - h * 0.72).toFixed(1)}" rx="${(h * 0.07).toFixed(1)}" ry="${(h * 0.08).toFixed(1)}" fill="#040404"/>
    <ellipse cx="${(x + h * 0.1).toFixed(1)}" cy="${(y - h * 0.4).toFixed(1)}" rx="${(h * 0.05).toFixed(1)}" ry="${(h * 0.065).toFixed(1)}" fill="#040404"/>
    <path d="${d1}" fill="#040404"/>
  </g>`;
}

/* 人群：按透视分布在远近不同的地面上，成组聚簇，允许重叠 */
const clusterSeeds = [
  { x: 470, n: 4, spread: 62 },
  { x: 610, n: 3, spread: 46 },
  { x: 706, n: 5, spread: 78 },
  { x: 842, n: 3, spread: 52 },
  { x: 946, n: 5, spread: 84 },
  { x: 1074, n: 4, spread: 60 },
  { x: 1160, n: 2, spread: 34 },
];
const people = [];
for (const cs of clusterSeeds) {
  for (let i = 0; i < cs.n; i++) {
    const dx = (R() - 0.5) * cs.spread;
    const y = 700 + R() * 96;              // 704..800，越小越远
    const depth = (y - 700) / 96;           // 0 远 → 1 近
    const h = 84 + depth * 46 + R() * 16;   // 84..146
    people.push([cs.x + dx, y, h, (R() - 0.5) * 9, 0.86 + R() * 0.14]);
  }
}
people.sort((a, b) => a[1] - b[1]);       // 远的先画，近的压上去
const crowd = people.map(([x, y, h, lean, op]) => walker(x, y, h, lean, op)).join('') +
  sitter(354, 762, 118, 0.94) + sitter(1216, 772, 124, 0.92);

/* 街尾矮墙与瓦砾 */
const rubble = `<g fill="#070605">
  <path d="M 300 700 L 356 686 L 400 694 L 452 682 L 520 690 L 574 680 L 620 690 L 640 700 L 300 700 Z" opacity="0.9"/>
  <path d="M 980 698 L 1040 684 L 1098 692 L 1160 682 L 1230 690 L 1290 700 L 980 700 Z" opacity="0.9"/>
</g>`;

/* 一个挑担的身影（较前，右侧） */
const porter = `<g opacity="0.94" fill="#030303">
  <ellipse cx="1298" cy="672" rx="23" ry="26"/>
  <path d="M 1272 700 L 1324 700 L 1336 898 L 1260 898 Z"/>
  <path d="M 1248 688 L 1358 684" stroke="#060505" stroke-width="7"/>
  <path d="M 1254 688 L 1246 758" stroke="#060505" stroke-width="5"/>
  <path d="M 1354 684 L 1360 758" stroke="#060505" stroke-width="5"/>
  <ellipse cx="1244" cy="764" rx="21" ry="15" fill="#0a0806"/>
  <ellipse cx="1362" cy="764" rx="21" ry="15" fill="#0a0806"/>
</g>`;

/* ---------- 远处火光 ---------- */
const glow = `
<ellipse cx="800" cy="596" rx="740" ry="250" fill="url(#fireFar)"/>
<ellipse cx="470" cy="582" rx="190" ry="86" fill="url(#fireFar)" opacity="0.62"/>
<ellipse cx="1178" cy="588" rx="160" ry="74" fill="url(#fireFar)" opacity="0.52"/>
<ellipse cx="820" cy="676" rx="520" ry="70" fill="url(#roadRefl)"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#08090c"/>
    <stop offset="42%" stop-color="#151310"/>
    <stop offset="72%" stop-color="#3d2a1a"/>
    <stop offset="100%" stop-color="#221609"/>
  </linearGradient>
  <linearGradient id="facadeG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#100e0a"/>
    <stop offset="60%" stop-color="#0a0806"/>
    <stop offset="100%" stop-color="#030302"/>
  </linearGradient>
  <linearGradient id="roadG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3a2a1a"/>
    <stop offset="18%" stop-color="#241a12"/>
    <stop offset="55%" stop-color="#0d0b09"/>
    <stop offset="100%" stop-color="#020202"/>
  </linearGradient>
  <radialGradient id="roadRefl" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#c07c3c" stop-opacity="0.22"/>
    <stop offset="100%" stop-color="#c07c3c" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="fireFar" cx="50%" cy="62%" r="52%">
    <stop offset="0" stop-color="#ff9440" stop-opacity="0.30"/>
    <stop offset="100%" stop-color="#ff9440" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="groundHaze" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#d98a44" stop-opacity="0.16"/>
    <stop offset="100%" stop-color="#d98a44" stop-opacity="0"/>
  </radialGradient>
  <filter id="rimBlur" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="2.6"/>
  </filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.88" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.13"/></feComponentTransfer>
  </filter>
  <radialGradient id="vig" cx="50%" cy="44%" r="76%">
    <stop offset="38%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.92"/>
  </radialGradient>
</defs>

<rect width="${W}" height="${H}" fill="url(#skyG)"/>
${glow}
${facade('L')}
${facade('R')}
${poles}
${wires}
${road}
${rubble}
<ellipse cx="800" cy="716" rx="760" ry="120" fill="url(#groundHaze)"/>
${crowd}
${porter}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(OUT);
console.log('ok ->', OUT);
