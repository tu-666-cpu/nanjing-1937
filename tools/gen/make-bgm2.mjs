// 生成《金陵1937：最后的八天》BGM v2
// 统一织体 = 参考视频 17.5–31.0s（即旧 wall.mp3 的 1.92–15.42s）：
//   D–A 空五度持续低音（无三度、无和弦进行）
//   + 每 1.9 秒一次单发低频脉动（无第二击、无渐密）
//   + 每 13 秒一次的号角式长音
//   无 hi 鼓、无踩点、无高频镲片 → 谱质心 ~186Hz，起始点 ~0.8 次/秒
// 纯 JS 合成 + lamejs 编码 MP3，44.1kHz 单声道
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

// lamejs 的 npm 包把 MPEGMode/Lame/BitStream 当全局变量，ESM 下需手动补上
const require = createRequire(import.meta.url);
const LAME_SRC = require.resolve('lamejs/src/js/index.js').replace(/index\.js$/, '');
global.MPEGMode = require(LAME_SRC + 'MPEGMode.js');
global.Lame = require(LAME_SRC + 'Lame.js');
global.BitStream = require(LAME_SRC + 'BitStream.js');
const { Mp3Encoder } = require('lamejs');

const SR = 44100;
const OUT = process.argv[2] || '.';
mkdirSync(OUT, { recursive: true });

const rnd = (() => { let s = 20251213; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })();

/* ---------- 基础声部 ---------- */

// 周期化持续低音：频率与 LFO 都吸附到 1/D 的整数倍，保证整段严格循环、无接缝
function drone(D, layers) {
  const n = Math.round(D * SR);
  const buf = new Float32Array(n);
  for (const L of layers) {
    const hz = Math.round(L.hz * D) / D;
    const lhz = L.lfo ? Math.round(L.lfo * D) / D : 0;
    const depth = L.depth ?? 0.12;
    const h2 = L.h2 ?? 0.10;
    const h3 = L.h3 ?? 0.03;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const lfo = lhz ? 1 - depth + depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * lhz * t)) : 1;
      const w = 2 * Math.PI * hz * t;
      const v = Math.sin(w) + h2 * Math.sin(2 * w) + h3 * Math.sin(3 * w);
      buf[i] += v * lfo * L.gain;
    }
  }
  return buf;
}

// 号角式长音（缓慢起落，不是鼓）
function horn(buf, t0, dur, midi, gain = 0.1, attack = 1.2, release = 2.5) {
  const n = Math.floor(dur * SR), s0 = Math.floor(t0 * SR), base = 440 * Math.pow(2, (midi - 69) / 12);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env =
      Math.min(1, t / attack) *
      Math.min(1, Math.max(0, (dur - t) / release)) *
      (0.90 + 0.10 * Math.sin(t * 0.9));
    const v =
      Math.sin(2 * Math.PI * base * t) * 0.72 +
      Math.sin(2 * Math.PI * base * 2.002 * t) * 0.16 +
      Math.sin(2 * Math.PI * base * 3.001 * t) * 0.05 +
      Math.sin(2 * Math.PI * base * 0.5 * t) * 0.10;
    const k = s0 + i;
    if (k >= 0 && k < buf.length) buf[k] += v * env * gain;
  }
}

// 低频鼓：参考段里"每 1.6 秒一次"的就是它（1.6s 周期、单次、无第二击）
function drum(buf, t0, gain = 0.26) {
  const dur = 0.9, n = Math.floor(dur * SR), s0 = Math.floor(t0 * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fr = 96 * Math.exp(-t * 3.2) + 42;
    ph += (2 * Math.PI * fr) / SR;
    const v = Math.sin(ph) * Math.exp(-t * 4.2);
    const k = s0 + i;
    if (k >= 0 && k < buf.length) buf[k] += v * gain;
  }
}

// 极轻的低频气声（只走 500Hz 以下，不抬高频）
function air(buf, gain = 0.02) {
  let lp = 0, lp2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const n = rnd() * 2 - 1;
    lp += (n - lp) * 0.02;
    lp2 += (lp - lp2) * 0.05;
    buf[i] += lp2 * gain;
  }
}

/* ---------- 简易混响（梳状 + 全通） ---------- */
function reverb(buf, mix = 0.3, decay = 0.72) {
  const combs = [1237, 1511, 1789, 2011].map((d) => ({ d, b: new Float32Array(d), i: 0 }));
  const aps = [331, 557].map((d) => ({ d, b: new Float32Array(d), i: 0 }));
  const out = new Float32Array(buf.length);
  for (let k = 0; k < buf.length; k++) {
    let s = 0;
    for (const c of combs) {
      const y = c.b[c.i];
      c.b[c.i] = buf[k] + y * decay;
      c.i = (c.i + 1) % c.d;
      s += y;
    }
    s *= 0.25;
    for (const a of aps) {
      const bv = a.b[a.i];
      const y = -s + bv;
      a.b[a.i] = s + bv * 0.5;
      a.i = (a.i + 1) % a.d;
      s = y;
    }
    out[k] = buf[k] * (1 - mix) + s * mix;
  }
  return out;
}

function normalize(buf, peak = 0.74) {
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  if (m < 1e-6) return buf;
  const g = peak / m;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

/* 无缝循环：缓冲比乐曲长 tailSec，把多出来的余韵折回开头 */
function fold(buf, bodyLen, tailSec) {
  const n = Math.floor(tailSec * SR);
  const out = new Float32Array(bodyLen);
  out.set(buf.subarray(0, bodyLen));
  for (let i = 0; i < n; i++) out[i] += buf[bodyLen + i];
  return out;
}

function encodeMp3(buf, path, kbps = 112) {
  const pcm = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const enc = new Mp3Encoder(1, SR, kbps);
  const chunks = [];
  const BLK = 1152;
  for (let i = 0; i < pcm.length; i += BLK) {
    const d = enc.encodeBuffer(pcm.subarray(i, Math.min(i + BLK, pcm.length)));
    if (d.length) chunks.push(Buffer.from(d));
  }
  const end = enc.flush();
  if (end.length) chunks.push(Buffer.from(end));
  const all = Buffer.concat(chunks);
  writeFileSync(path, all);
  console.log('  ->', path, (all.length / 1024).toFixed(0), 'KB');
}

/* ---------- 统一配方 ---------- */
// 音高：D 与 A（空五度），不出现三度 → 与参考段一致
const D1 = 36.71, D2 = 73.42, A2 = 110.00, D3 = 146.83, A3 = 220.00, D4 = 293.66, A4 = 440.00;

const BED_FULL = [
  { hz: D1, gain: 0.030, lfo: 0.031, depth: 0.10, h2: 0.05 },
  { hz: D2, gain: 0.105, lfo: 0.047, depth: 0.13, h2: 0.16 },
  { hz: A2, gain: 0.078, lfo: 0.053, depth: 0.16, h2: 0.14 },
  { hz: D3, gain: 0.040, lfo: 0.067, depth: 0.18, h2: 0.16 },
  { hz: A3, gain: 0.026, lfo: 0.041, depth: 0.20, h2: 0.18 },
  { hz: D4, gain: 0.022, lfo: 0.058, depth: 0.16, h2: 0.40, h3: 0.14 },
  { hz: A4, gain: 0.011, lfo: 0.049, depth: 0.18, h2: 0.36, h3: 0.10 },
];
const BED_SOFT = BED_FULL.map((l) => ({ ...l, gain: l.gain * 0.86 }));

// 参考段的核心节奏：约 1.9 秒一次，单次，无第二击、无渐密
const PULSE = 1.9;

function build({ D, bed, horns, drumGain = 0.26, airGain = 0.018, revMix = 0.34, revDecay = 0.70, extra }) {
  const TAIL = 3.5;
  const body = drone(D, bed);
  const trans = new Float32Array(Math.round((D + TAIL) * SR));

  for (let t = 0; t < D - 0.6; t += PULSE) drum(trans, t, drumGain * (0.95 + 0.10 * rnd()));
  for (const h of horns) {
    horn(trans, h.t, h.dur ?? 6, h.midi, h.gain ?? 0.1);
    if (h.midi2) horn(trans, h.t, h.dur ?? 6, h.midi2, (h.gain ?? 0.1) * 0.5);
  }
  if (airGain > 0) air(trans, airGain);
  if (extra) extra(trans, D);

  const folded = fold(trans, body.length, TAIL);
  for (let i = 0; i < body.length; i++) body[i] += folded[i];

  return normalize(reverb(body, revMix, revDecay), 0.74);
}

const hornsBase = (starts) => starts.map((t) => ({ t, midi: 62, midi2: 69, gain: 0.10 }));

const tracks = {
  // 标题：与参考段完全同构
  title: () => build({
    D: 40, bed: BED_FULL, airGain: 0.018, revMix: 0.36,
    horns: hornsBase([0, 13, 26]),
  }),
  // 议事：多一层同相的五度长音，密度一致
  council: () => build({
    D: 44, bed: BED_FULL, airGain: 0.014, revMix: 0.32,
    horns: hornsBase([2, 15, 28]).concat([{ t: 34, midi: 57, midi2: 64, gain: 0.07 }]),
  }),
  // 城墙：基准曲，鼓点密度与参考段相同（1.6 秒一次，不再渐密）
  wall: () => build({
    D: 40, bed: BED_FULL, airGain: 0.016, revMix: 0.34,
    horns: hornsBase([0, 13, 26]),
  }),
  // 江边：多一层极低气声，其余一致
  river: () => build({
    D: 48, bed: BED_FULL, airGain: 0.026, revMix: 0.42,
    horns: hornsBase([4, 17, 30]),
  }),
  // 纪念：整体压一档，织体不变
  memorial: () => build({
    D: 52, bed: BED_SOFT, airGain: 0.012, revMix: 0.46, revDecay: 0.78, drumGain: 0.20,
    horns: hornsBase([6, 24, 42]),
  }),
  // 结局：末段长音上行半句，密度不变
  ending: () => build({
    D: 36, bed: BED_FULL, airGain: 0.014, revMix: 0.40,
    horns: hornsBase([2, 14]).concat([{ t: 26, midi: 64, midi2: 71, gain: 0.09 }]),
  }),
};

const only = process.argv[3];
for (const [name, fn] of Object.entries(tracks)) {
  if (only && name !== only) continue;
  console.log('render', name);
  encodeMp3(fn(), resolve(OUT, name + '.mp3'));
}
console.log('done');
