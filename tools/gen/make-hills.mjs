// 紫金山：黄昏山脊剪影 / 远处炮火 / 落雪
import sharp from 'sharp';

const W = 1600, H = 900;
const OUT = 'D:/金陵1937：最后八天/game/background/hills.jpg';

function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const R = rnd(12071937);

/* 山脊：用带噪点的折线生成，越远越亮 */
function ridge(baseY, amp, step, seed, fill, op) {
  const r = rnd(seed);
  const pts = [];
  for (let x = -80; x <= W + 80; x += step) {
    const y = baseY - Math.sin(x / 520 + seed) * amp * 0.6 - r() * amp;
    pts.push([x, y]);
  }
  let d = `M -80 ${H} L ${pts[0][0]} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` Q ${mx.toFixed(1)} ${(y0 + (y1 - y0) * 0.35).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  d += ` L ${W + 80} ${H} Z`;
  return `<path d="${d}" fill="${fill}" opacity="${op}"/>`;
}

/* 松树剪影 */
function pine(x, y, h, op) {
  const w = h * 0.34;
  return `<g opacity="${op}" fill="#05070a">
    <rect x="${(x - 2).toFixed(1)}" y="${(y - h * 0.18).toFixed(1)}" width="4" height="${(h * 0.2).toFixed(1)}"/>
    <path d="M ${x} ${y - h} L ${(x + w * 0.5).toFixed(1)} ${(y - h * 0.55).toFixed(1)} L ${(x + w * 0.16).toFixed(1)} ${(y - h * 0.55).toFixed(1)}
      L ${(x + w * 0.72).toFixed(1)} ${(y - h * 0.26).toFixed(1)} L ${(x - w * 0.72).toFixed(1)} ${(y - h * 0.26).toFixed(1)}
      L ${(x - w * 0.16).toFixed(1)} ${(y - h * 0.55).toFixed(1)} L ${(x - w * 0.5).toFixed(1)} ${(y - h * 0.55).toFixed(1)} Z"/>
  </g>`;
}

const trees = Array.from({ length: 22 }, () => {
  const x = R() * W;
  const h = 70 + R() * 110;
  return pine(x, 812 + R() * 60, h, 0.5 + R() * 0.45);
}).join('');

/* 远处的火点与烟柱 */
const fires = Array.from({ length: 6 }, () => {
  const x = 180 + R() * 1240;
  const y = 612 + R() * 46;
  const r = 7 + R() * 11;
  return { x, y, r };
});

const fireG = fires.map(f => `
  <ellipse cx="${f.x.toFixed(0)}" cy="${(f.y - 6).toFixed(0)}" rx="${(f.r * 2.6).toFixed(0)}" ry="${(f.r * 2.2).toFixed(0)}" fill="url(#fireG)" opacity="0.42"/>
  <ellipse cx="${f.x.toFixed(0)}" cy="${f.y.toFixed(0)}" rx="${(f.r * 0.55).toFixed(0)}" ry="${(f.r * 0.36).toFixed(0)}" fill="#ffc586" opacity="0.62"/>`).join('');

const smoke = fires.map((f, i) => `
  <path d="M ${f.x.toFixed(0)} ${f.y.toFixed(0)}
    C ${(f.x + 40).toFixed(0)} ${(f.y - 90).toFixed(0)}, ${(f.x - 20).toFixed(0)} ${(f.y - 160).toFixed(0)}, ${(f.x + 60).toFixed(0)} ${(f.y - 250).toFixed(0)}"
    fill="none" stroke="#2a2620" stroke-width="${(26 + i * 4).toFixed(0)}" opacity="0.18" filter="url(#smokeBlur)"/>`).join('');

/* 雪 */
const snow = Array.from({ length: 260 }, () => {
  const x = R() * W, y = R() * H, r = 0.6 + R() * 1.5, o = 0.10 + R() * 0.34;
  return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#e8e4da" opacity="${o.toFixed(2)}"/>`;
}).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#141821"/>
    <stop offset="26%" stop-color="#26282c"/>
    <stop offset="52%" stop-color="#4a423a"/>
    <stop offset="70%" stop-color="#6d5540"/>
    <stop offset="86%" stop-color="#3d3026"/>
    <stop offset="100%" stop-color="#14100c"/>
  </linearGradient>
  <radialGradient id="sunG" cx="72%" cy="66%" r="34%">
    <stop offset="0" stop-color="#c98a4a" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#c98a4a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="fireG" cx="50%" cy="60%" r="50%">
    <stop offset="0" stop-color="#ffb15c" stop-opacity="0.7"/>
    <stop offset="100%" stop-color="#ffb15c" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="hazeG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#6a6050" stop-opacity="0.30"/>
    <stop offset="100%" stop-color="#6a6050" stop-opacity="0"/>
  </linearGradient>
  <filter id="smokeBlur"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="hazeBlur"><feGaussianBlur stdDeviation="26"/></filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.15"/></feComponentTransfer>
  </filter>
  <radialGradient id="vig" cx="50%" cy="50%" r="72%">
    <stop offset="42%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="0.86"/>
  </radialGradient>
</defs>

<rect width="${W}" height="${H}" fill="url(#skyG)"/>
<ellipse cx="${W * 0.72}" cy="${H * 0.66}" rx="560" ry="300" fill="url(#sunG)"/>

${ridge(470, 90, 70, 11, '#3f4148', 0.9)}
${ridge(560, 120, 58, 23, '#2f3339', 0.95)}
${ridge(650, 110, 48, 37, '#1e2228', 0.97)}
${ridge(740, 90, 40, 51, '#101318', 1)}

<rect y="600" width="${W}" height="220" fill="url(#hazeG)" opacity="0.7"/>
${smoke}
${fireG}
${ridge(830, 60, 34, 67, '#070809', 1)}
${trees}
${snow}
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.55" fill="#808080"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(OUT);
console.log('ok ->', OUT);
