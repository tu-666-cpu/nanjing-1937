import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

// 立绘 v11：暗场剪影 · 站姿全身
// 上一版的致命问题：躯干是一根从肩到地的直筒 → 读作"柱子/墓碑"。
// 这一版加了三样东西：① 髋部收窄 ② 两条分立的腿 ③ 与躯干分离的双臂。

const W = 1024, H = 1536;
const CX = 512;

const HEAD_TOP = 148, HEAD_H = 200, HEAD_W = 172;
const NECK_BOT = 402;
const SHO_Y = 428, SHO_END = 486, SHO_HALF = 196;
const WAIST_Y = 742, WAIST_HALF = 152;
const HIP_Y = 906, HIP_HALF = 162;

const FIGURES = [
  { id: 'liu',  hat: 'peaked', sh: 410, dy: 0,  deco: 'collar',  hk: 0.94 },
  { id: 'tang', hat: 'peaked', sh: 442, dy: -6, deco: 'sash',    hk: 0.90 },
  { id: 'ye',   hat: 'helmet', sh: 454, dy: 6,  deco: 'strap',   hk: 0.88 },
  { id: 'xiao', hat: 'helmet', sh: 412, dy: 10, deco: 'strap',   hk: 0.94 },
  { id: 'chen', hat: 'peaked', sh: 398, dy: 8,  deco: 'glasses', hk: 0.98 },
  { id: 'zhou', hat: 'fedora', sh: 404, dy: 12, deco: 'gown',    hk: 0.96 },
];

function headPath(cx, dy) {
  const t = HEAD_TOP + dy, hw = HEAD_W / 2, b = t + HEAD_H, jaw = b - 22;
  return `M ${cx - hw * 0.9} ${t + 66}
    C ${cx - hw} ${t + 22}, ${cx - hw * 0.6} ${t}, ${cx} ${t}
    C ${cx + hw * 0.6} ${t}, ${cx + hw} ${t + 22}, ${cx + hw * 0.9} ${t + 66}
    C ${cx + hw * 0.95} ${t + 106}, ${cx + hw * 0.8} ${jaw - 16}, ${cx + hw * 0.42} ${jaw}
    C ${cx + hw * 0.18} ${b}, ${cx - hw * 0.18} ${b}, ${cx - hw * 0.42} ${jaw}
    C ${cx - hw * 0.8} ${jaw - 16}, ${cx - hw * 0.95} ${t + 106}, ${cx - hw * 0.9} ${t + 66} Z`;
}

// 躯干：肩 → 腰（收）→ 髋
function torsoPath(cx, dy, sh) {
  const shHalf = sh / 2, sy = SHO_Y + dy, nk = 52;
  const wHalf = shHalf * (WAIST_HALF / SHO_HALF);
  const hHalf = shHalf * (HIP_HALF / SHO_HALF);
  return `M ${cx - nk} ${NECK_BOT - 34}
    C ${cx - nk - 36} ${sy - 10}, ${cx - shHalf + 54} ${sy - 6}, ${cx - shHalf} ${SHO_END + dy}
    C ${cx - shHalf + 2} ${sy + 150}, ${cx - wHalf} ${WAIST_Y - 60}, ${cx - wHalf} ${WAIST_Y}
    C ${cx - wHalf} ${WAIST_Y + 90}, ${cx - hHalf} ${HIP_Y - 40}, ${cx - hHalf} ${HIP_Y}
    L ${cx + hHalf} ${HIP_Y}
    C ${cx + hHalf} ${HIP_Y - 40}, ${cx + wHalf} ${WAIST_Y + 90}, ${cx + wHalf} ${WAIST_Y}
    C ${cx + wHalf} ${WAIST_Y - 60}, ${cx + shHalf - 2} ${sy + 150}, ${cx + shHalf} ${SHO_END + dy}
    C ${cx + shHalf - 54} ${sy - 6}, ${cx + nk + 36} ${sy - 10}, ${cx + nk} ${NECK_BOT - 34} Z`;
}

// 两条腿 + 靴：膝盖收窄、脚踝再收、靴头外扩，避免"睡袋/直筒"读法
function legsPath(cx, dy, sh) {
  const shHalf = sh / 2;
  const hHalf = shHalf * (HIP_HALF / SHO_HALF);
  const gap = hHalf * 0.30;
  const o = hHalf;
  const kneeY = HIP_Y + 296;
  const ankY = H - 176;
  const kIn = gap + 4, kOut = o - 4;
  const aIn = gap + 20, aOut = o - 26;
  const leg = (s) => `M ${cx + s * o} ${HIP_Y - 10}
    L ${cx + s * gap} ${HIP_Y - 10}
    C ${cx + s * kIn} ${HIP_Y + 120}, ${cx + s * kIn} ${kneeY - 90}, ${cx + s * kIn} ${kneeY}
    C ${cx + s * aIn} ${kneeY + 150}, ${cx + s * aIn} ${ankY - 110}, ${cx + s * aIn} ${ankY}
    L ${cx + s * (aIn - 4)} ${ankY + 34}
    L ${cx + s * (aOut + 40)} ${ankY + 34}
    C ${cx + s * (aOut + 44)} ${ankY + 74}, ${cx + s * (aOut + 30)} ${H - 26}, ${cx + s * (aOut + 22)} ${H}
    L ${cx + s * (aOut - 30)} ${H}
    C ${cx + s * (aOut - 12)} ${H - 40}, ${cx + s * aOut} ${ankY + 80}, ${cx + s * aOut} ${ankY}
    C ${cx + s * kOut} ${kneeY + 150}, ${cx + s * kOut} ${kneeY - 90}, ${cx + s * kOut} ${kneeY}
    C ${cx + s * (o - 2)} ${HIP_Y + 120}, ${cx + s * o} ${HIP_Y + 60}, ${cx + s * o} ${HIP_Y - 10} Z`;
  return leg(-1) + ' ' + leg(1);
}

// 双臂：从肩部袖山垂下；收缩到躯干肩宽之内，靠明度差和内侧暗缝分离
function armPaths(cx, dy, sh) {
  const shHalf = sh / 2, sy = SHO_Y + dy;
  const outTop = shHalf - 6, outBot = shHalf + 2;
  const innTop = shHalf - 78, innBot = shHalf - 56;
  const elbowY = sy + 296, handY = HIP_Y + 92;
  const L = `M ${cx - innTop} ${sy + 34}
    C ${cx - outTop + 4} ${sy + 40}, ${cx - outTop - 6} ${sy + 78}, ${cx - outTop - 8} ${sy + 168}
    C ${cx - outTop - 10} ${elbowY - 60}, ${cx - outBot - 6} ${elbowY + 80}, ${cx - outBot} ${handY}
    L ${cx - innBot} ${handY - 4}
    C ${cx - innBot - 6} ${elbowY + 110}, ${cx - innTop + 2} ${elbowY - 60}, ${cx - innTop} ${sy + 34} Z`;
  const R = `M ${cx + innTop} ${sy + 34}
    C ${cx + outTop - 4} ${sy + 40}, ${cx + outTop + 6} ${sy + 78}, ${cx + outTop + 8} ${sy + 168}
    C ${cx + outTop + 10} ${elbowY - 60}, ${cx + outBot + 6} ${elbowY + 80}, ${cx + outBot} ${handY}
    L ${cx + innBot} ${handY - 4}
    C ${cx + innBot + 6} ${elbowY + 110}, ${cx + innTop - 2} ${elbowY - 60}, ${cx + innTop} ${sy + 34} Z`;
  return L + ' ' + R;
}

// 手臂内侧的暗缝：躯干与手臂之间的分界线（剪影里唯一能读出"两件体积"的手段）
function armEdge(cx, dy, sh) {
  const shHalf = sh / 2, sy = SHO_Y + dy;
  const innTop = shHalf - 78, innBot = shHalf - 56;
  const elbowY = sy + 296, handY = HIP_Y + 92;
  return `<g fill="none" stroke="rgba(0,0,0,0.78)" stroke-width="7" stroke-linecap="round">
    <path d="M ${cx - innTop + 4} ${sy + 10} C ${cx - innTop + 6} ${elbowY - 60}, ${cx - innBot - 4} ${elbowY + 110}, ${cx - innBot + 2} ${handY - 10}"/>
    <path d="M ${cx + innTop - 4} ${sy + 10} C ${cx + innTop - 6} ${elbowY - 60}, ${cx + innBot + 4} ${elbowY + 110}, ${cx + innBot - 2} ${handY - 10}"/>
  </g>`;
}

function crownPath(cx, dy, kind) {
  const t = HEAD_TOP + dy, hw = HEAD_W / 2;
  if (kind === 'helmet') {
    const cw = hw + 32;
    return `M ${cx - cw} ${t + 128}
      C ${cx - cw - 20} ${t + 34}, ${cx - cw * 0.54} ${t - 66}, ${cx} ${t - 66}
      C ${cx + cw * 0.54} ${t - 66}, ${cx + cw + 20} ${t + 34}, ${cx + cw} ${t + 128}
      C ${cx + cw * 0.54} ${t + 142}, ${cx - cw * 0.54} ${t + 142}, ${cx - cw} ${t + 128} Z`;
  }
  if (kind === 'fedora') {
    // 礼帽：窄冠、顶面微凹（fedora 的折痕），直侧壁
    const cw = hw - 2;
    return `M ${cx - cw} ${t + 74}
      L ${cx - cw + 1} ${t + 18}
      C ${cx - cw * 0.42} ${t + 8}, ${cx - cw * 0.12} ${t + 24}, ${cx} ${t + 24}
      C ${cx + cw * 0.12} ${t + 24}, ${cx + cw * 0.42} ${t + 8}, ${cx + cw - 1} ${t + 18}
      L ${cx + cw} ${t + 74}
      C ${cx + cw * 0.5} ${t + 86}, ${cx - cw * 0.5} ${t + 86}, ${cx - cw} ${t + 74} Z`;
  }
  // 大檐帽：正面视角 —— 略宽的帽墙 + 弧形平顶（前高后低看不出来，所以靠比例区分）
  const cw = hw + 12;
  return `M ${cx - cw} ${t + 104}
    L ${cx - cw + 3} ${t + 30}
    C ${cx - cw * 0.5} ${t + 14}, ${cx + cw * 0.5} ${t + 14}, ${cx + cw - 3} ${t + 30}
    L ${cx + cw} ${t + 104}
    C ${cx + cw * 0.5} ${t + 116}, ${cx - cw * 0.5} ${t + 116}, ${cx - cw} ${t + 104} Z`;
}

function brimPath(cx, dy, kind) {
  const t = HEAD_TOP + dy, hw = HEAD_W / 2;
  if (kind === 'helmet') {
    const cw = hw + 14;
    return `M ${cx - cw} ${t + 126}
      C ${cx - cw * 0.28} ${t + 112}, ${cx + cw * 0.28} ${t + 112}, ${cx + cw} ${t + 126}
      L ${cx + cw - 4} ${t + 150}
      C ${cx + cw * 0.28} ${t + 138}, ${cx - cw * 0.28} ${t + 138}, ${cx - cw + 4} ${t + 150} Z`;
  }
  if (kind === 'fedora') {
    // 礼帽：宽而薄的檐，两侧翘起
    const r = hw + 40;
    return `M ${cx - r} ${t + 62}
      C ${cx - hw * 0.5} ${t + 76}, ${cx + hw * 0.5} ${t + 76}, ${cx + r} ${t + 62}
      C ${cx + r + 3} ${t + 82}, ${cx - r - 3} ${t + 82}, ${cx - r} ${t + 62} Z`;
  }
  // 大檐帽：前檐横带，比帽墙宽一档，中间微微下弯
  const cw = hw + 30;
  return `M ${cx - cw} ${t + 96}
    C ${cx - cw * 0.34} ${t + 84}, ${cx + cw * 0.34} ${t + 84}, ${cx + cw} ${t + 96}
    C ${cx + cw * 0.6} ${t + 126}, ${cx - cw * 0.6} ${t + 126}, ${cx - cw} ${t + 96} Z`;
}

function deco(cx, dy, sh, kind) {
  const shHalf = sh / 2, sy = SHO_Y + dy;
  const seam = `<g stroke="rgba(0,0,0,0.55)" stroke-width="8" fill="none">
    <path d="M ${cx - shHalf + 40} ${sy + 40} L ${cx - shHalf + 30} ${HIP_Y}"/>
    <path d="M ${cx + shHalf - 40} ${sy + 40} L ${cx + shHalf - 30} ${HIP_Y}"/>
  </g>`;
  if (kind === 'sash') {
    return seam + `<path d="M ${cx - shHalf + 58} ${sy + 18} L ${cx + shHalf - 96} ${sy + 430}"
      stroke="rgba(212,172,114,0.32)" stroke-width="16" fill="none"/>`;
  }
  if (kind === 'strap') {
    const x1 = cx - shHalf + 30, y1 = sy + 34;
    const x2 = cx + shHalf - 40, y2 = sy + 392;
    const cells = [0.24, 0.36, 0.48, 0.60, 0.72].map((k) => {
      const px = x1 + (x2 - x1) * k, py = y1 + (y2 - y1) * k;
      return `<rect x="${px - 15}" y="${py - 26}" width="30" height="52" rx="3" fill="rgba(226,190,138,0.30)"/>`;
    }).join('');
    return seam + `<path d="M ${x1} ${y1} L ${x2} ${y2}"
      stroke="rgba(212,172,114,0.26)" stroke-width="34" fill="none" stroke-linecap="round"/>
    ${cells}`;
  }
  if (kind === 'collar') {
    return seam + `<g fill="rgba(216,176,118,0.84)">
      <rect x="${cx - 104}" y="${sy + 4}" width="58" height="26" rx="2"/>
      <rect x="${cx + 46}" y="${sy + 4}" width="58" height="26" rx="2"/>
    </g>
    <path d="M ${cx - 54} ${sy - 38} L ${cx} ${sy + 104} L ${cx + 54} ${sy - 38}"
      stroke="rgba(216,176,118,0.50)" stroke-width="3.2" fill="none"/>
    <g fill="rgba(252,236,204,0.54)">
      <circle cx="${cx}" cy="${sy + 138}" r="4.6"/><circle cx="${cx}" cy="${sy + 180}" r="4.6"/>
      <circle cx="${cx}" cy="${sy + 222}" r="4.6"/><circle cx="${cx}" cy="${sy + 264}" r="4.6"/>
    </g>
    <path d="M ${cx - 44} ${WAIST_Y - 6} L ${cx + 44} ${WAIST_Y - 6}" stroke="rgba(216,176,118,0.42)" stroke-width="20"/>`;
  }
  if (kind === 'glasses') {
    const gy = HEAD_TOP + dy + HEAD_H * 0.42;
    return seam + `<g opacity="0.68" stroke="rgba(248,238,220,1)" stroke-width="4.2" fill="none">
      <circle cx="${cx - 38}" cy="${gy}" r="26"/><circle cx="${cx + 38}" cy="${gy}" r="26"/>
      <path d="M ${cx - 12} ${gy} L ${cx + 12} ${gy}"/>
      <path d="M ${cx - 64} ${gy - 6} L ${cx - 82} ${gy - 12}"/><path d="M ${cx + 64} ${gy - 6} L ${cx + 82} ${gy - 12}"/>
    </g>`;
  }
  if (kind === 'gown') {
    return seam + `<path d="M ${cx} ${sy + 16} L ${cx} ${HIP_Y + 40}" stroke="rgba(216,182,134,0.36)" stroke-width="4.4"/>
      <path d="M ${cx - 44} ${sy - 20} L ${cx} ${sy + 96} L ${cx + 44} ${sy - 20}"
      stroke="rgba(216,182,134,0.44)" stroke-width="3.6" fill="none"/>
      <g fill="rgba(250,232,198,0.42)">
        <circle cx="${cx + 12}" cy="${sy + 148}" r="4"/><circle cx="${cx - 12}" cy="${sy + 196}" r="4"/>
        <circle cx="${cx + 12}" cy="${sy + 244}" r="4"/>
      </g>`;
  }
  return seam;
}

function svgFor(f) {
  const cx = CX, dy = f.dy;
  const bodyFill = '#0a0c11';
  const headFill = '#0b0e14';
  const headD = headPath(cx, dy);
  const crownD = crownPath(cx, dy, f.hat);
  const brimD = brimPath(cx, dy, f.hat);
  const torsoD = torsoPath(cx, dy, f.sh);
  const hw = HEAD_W / 2;
  const legsD = legsPath(cx, dy, f.sh);
  const armsD = armPaths(cx, dy, f.sh);
  const bodyAll = torsoD + ' ' + legsD + ' ' + armsD;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0.72">
      <stop offset="0%" stop-color="rgba(246,212,158,0.90)"/>
      <stop offset="46%" stop-color="rgba(226,186,130,0.36)"/>
      <stop offset="100%" stop-color="rgba(226,186,130,0)"/>
    </linearGradient>
    <linearGradient id="sideSoft" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#000" stop-opacity="0.54"/>
      <stop offset="40%" stop-color="#000" stop-opacity="0.26"/>
      <stop offset="74%" stop-color="rgba(206,168,116,0.05)"/>
      <stop offset="92%" stop-color="rgba(226,186,130,0.15)"/>
      <stop offset="100%" stop-color="rgba(230,192,136,0.24)"/>
    </linearGradient>
    <linearGradient id="hatG" x1="0.15" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="#3a4351"/>
      <stop offset="34%" stop-color="#282f3b"/>
      <stop offset="72%" stop-color="#171c25"/>
      <stop offset="100%" stop-color="#0e1219"/>
    </linearGradient>
    <linearGradient id="fadeBottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.86" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="hemMask"><rect width="${W}" height="${H}" fill="url(#fadeBottom)"/></mask>
    <clipPath id="bodyClip"><path d="${bodyAll}"/><path d="${headD}"/></clipPath>
    <clipPath id="armClip"><path d="${armsD}"/></clipPath>
    <clipPath id="hatClip"><path d="${crownD}"/><path d="${brimD}"/></clipPath>
    <linearGradient id="rimFadeG" x1="0" y1="0.1" x2="1" y2="0.9">
      <stop offset="0%" stop-color="#fff"/>
      <stop offset="34%" stop-color="#fff"/>
      <stop offset="66%" stop-color="#1a1a1a"/>
      <stop offset="100%" stop-color="#000"/>
    </linearGradient>
    <mask id="rimMask"><rect x="${cx - 380}" y="0" width="760" height="${H}" fill="url(#rimFadeG)"/></mask>
    <filter id="glow"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="tight"><feGaussianBlur stdDeviation="2.8"/></filter>
  </defs>

  <g mask="url(#hemMask)">

    <g filter="url(#glow)" opacity="0.52" transform="translate(-17,-10)" mask="url(#rimMask)">
      <path d="${bodyAll}" fill="url(#rim)"/>
    </g>

    <!-- 腿（先画，被上衣下摆压住） -->
    <path d="${legsD}" fill="#0c0f15"/>

    <!-- 双臂（先画，被躯干压住内侧 → 只露外侧一段，读作"手臂在身侧"） -->
    <path d="${armsD}" fill="#05070a"/>
    <g clip-path="url(#armClip)">
      <rect x="${cx - 340}" y="0" width="680" height="${H}" fill="url(#sideSoft)"/>
    </g>

    <!-- 躯干 -->
    <path d="${torsoD}" fill="${bodyFill}"/>
    <g clip-path="url(#bodyClip)">
      <rect x="${cx - 340}" y="0" width="680" height="${H}" fill="url(#sideSoft)"/>
    </g>
    ${armEdge(cx, dy, f.sh)}

    ${deco(cx, dy, f.sh, f.deco)}

    <!-- 头 + 帽：围绕颈根缩放，修正头身比 -->
    <g transform="translate(${cx} ${NECK_BOT}) scale(${f.hk}) translate(${-cx} ${-NECK_BOT})">
      <rect x="${cx - 46}" y="${HEAD_TOP + dy + HEAD_H - 30}" width="92" height="${NECK_BOT - HEAD_TOP - HEAD_H + 56}" fill="${bodyFill}"/>

      <path d="${headD}" fill="${headFill}"/>
      <path d="${brimD}" fill="url(#hatG)"/>
      <path d="${crownD}" fill="url(#hatG)"/>
      <g clip-path="url(#hatClip)">
        <path d="${crownD}" fill="none" stroke="rgba(226,196,150,0.30)" stroke-width="3"/>
        <path d="${brimD}" fill="none" stroke="rgba(0,0,0,0.58)" stroke-width="4"/>
        <!-- 帽箍：大檐帽与礼帽各一条深色横带，形成「有帽檐」的读法 -->
        ${f.hat === 'peaked' ? `<rect x="${cx - hw - 30}" y="${HEAD_TOP + dy + 74}" width="${hw * 2 + 60}" height="22" fill="rgba(0,0,0,0.62)"/>
          <rect x="${cx - hw - 30}" y="${HEAD_TOP + dy + 74}" width="${hw * 2 + 60}" height="2.4" fill="rgba(216,176,118,0.34)"/>` : ''}
        ${f.hat === 'fedora' ? `<rect x="${cx - hw - 40}" y="${HEAD_TOP + dy + 48}" width="${hw * 2 + 80}" height="18" fill="rgba(0,0,0,0.66)"/>` : ''}
        ${f.hat === 'helmet' ? `<rect x="${cx - hw - 34}" y="${HEAD_TOP + dy + 104}" width="${hw * 2 + 68}" height="10" fill="rgba(0,0,0,0.5)"/>` : ''}
      </g>
      <g filter="url(#tight)" fill="none" stroke="rgba(252,226,184,0.42)" stroke-width="1.8" opacity="0.5">
        <path d="${headD}"/>
      </g>
      <g filter="url(#tight)" fill="none" stroke="rgba(232,198,150,0.40)" stroke-width="1.6" opacity="0.48">
        <path d="${crownD}"/>
        <path d="${brimD}"/>
      </g>
    </g>

    <!-- 肩线轮廓（不含腿，避免"柱子底边"） -->
    <g filter="url(#tight)" fill="none" stroke="rgba(252,226,184,0.38)" stroke-width="1.5" opacity="0.46">
      <path d="${torsoD}"/>
    </g>
  </g>
</svg>`;
}

const outDir = process.argv[2] || 'D:/金陵1937：最后八天/_shots/fig34';
mkdirSync(outDir, { recursive: true });

for (const f of FIGURES) {
  const svg = svgFor(f);
  writeFileSync(`${outDir}/${f.id}.svg`, svg);
  await sharp(Buffer.from(svg)).png().toFile(`${outDir}/${f.id}.png`);
}
console.log('done ->', outDir);
