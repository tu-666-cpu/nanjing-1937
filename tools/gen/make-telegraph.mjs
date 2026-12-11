// 从参考录屏里截取电报声，做成 game/vocal/sfx-telegraph.mp3
// 源：_toolchain/ff/tel.wav（22050Hz 单声道，来自 屏幕录制 2026-12-04 155102.mp4）
// 分析结论：858Hz 附近窄带嘀嗒，活跃段 1.12–3.86s，其余几乎静音
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const LAME_SRC = require.resolve('lamejs/src/js/index.js').replace(/index\.js$/, '');
global.MPEGMode = require(LAME_SRC + 'MPEGMode.js');
global.Lame = require(LAME_SRC + 'Lame.js');
global.BitStream = require(LAME_SRC + 'BitStream.js');
const { Mp3Encoder } = require('lamejs');

function readWav(p) {
  const raw = fs.readFileSync(p);
  let q = 12, fmt = null, dataOff = 0, dataLen = 0;
  while (q < raw.length - 8) {
    const id = raw.toString('ascii', q, q + 4);
    const sz = raw.readUInt32LE(q + 4);
    if (id === 'fmt ') fmt = { ch: raw.readUInt16LE(q + 10), sr: raw.readUInt32LE(q + 12), bits: raw.readUInt16LE(q + 22) };
    if (id === 'data') { dataOff = q + 8; dataLen = sz; break; }
    q += 8 + sz + (sz & 1);
  }
  const n = Math.floor(dataLen / (fmt.bits / 8) / fmt.ch);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = raw.readInt16LE(dataOff + i * fmt.ch * (fmt.bits / 8)) / 32768;
  return { x, sr: fmt.sr };
}

const SRC = 'D:/金陵1937：最后八天/_toolchain/ff/tel.wav';
const OUT = 'D:/金陵1937：最后八天/game/vocal/sfx-telegraph.mp3';

const { x, sr } = readWav(SRC);
const t0 = 1.10, t1 = 3.92;
const a = Math.floor(t0 * sr), b = Math.min(x.length, Math.floor(t1 * sr));
const n = b - a;
const seg = new Float32Array(n);

// 去直流
let dc = 0;
for (let i = a; i < b; i++) dc += x[i];
dc /= n;
for (let i = 0; i < n; i++) seg[i] = x[i + a] - dc;

// 轻微高通（去掉低频嗡声，保留 840Hz 嘀嗒）
let prevIn = 0, prevOut = 0;
const hpA = 0.972; // ~180Hz @22050
for (let i = 0; i < n; i++) {
  const v = seg[i];
  const o = hpA * (prevOut + v - prevIn);
  prevIn = v; prevOut = o; seg[i] = o;
}

// 归一化到 peak 0.5（约 -6 dBFS），比 BGM 峰值低，不会盖住音乐
let pk = 0;
for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(seg[i]));
const k = pk > 0 ? 0.5 / pk : 1;

// 头尾 10ms 淡入淡出，避免爆音
const fadeN = Math.floor(0.010 * sr);
const pcm = new Int16Array(n);
for (let i = 0; i < n; i++) {
  let f = 1;
  if (i < fadeN) f = i / fadeN;
  else if (i > n - fadeN) f = (n - i) / fadeN;
  const v = Math.max(-1, Math.min(1, seg[i] * k * f));
  pcm[i] = Math.round(v * 32767);
}

const enc = new Mp3Encoder(1, sr, 128);
const chunks = [];
const BLOCK = 1152;
for (let i = 0; i < pcm.length; i += BLOCK) {
  const buf = enc.encodeBuffer(pcm.subarray(i, i + BLOCK));
  if (buf.length) chunks.push(Buffer.from(buf));
}
const tail = enc.flush();
if (tail.length) chunks.push(Buffer.from(tail));
const data = Buffer.concat(chunks);
fs.writeFileSync(OUT, data);
console.log(`sfx-telegraph.mp3  ${(data.length / 1024).toFixed(1)}KB  ${(n / sr).toFixed(2)}s  peak 0.5  sr=${sr}`);
