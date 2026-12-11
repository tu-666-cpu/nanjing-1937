// 第二轮音效调整：
//   1) sfx-alarm.mp3 —— 换成二战时期电动/手摇空袭警报（缓慢升降的「呜——呜——」），
//      电平压到与 BGM（mean ≈ -15.3 dB）大致相当，不再比音乐响 4 dB。
//   2) sfx-blast.mp3 —— 软化：去掉贴脸的 4kHz 爆裂瞬态与过深的下潜，
//      加长 attack、拉长尾音，读作「城外远处的爆炸」而不是「耳边炸开」。
// 输出到 game/vocal/*.mp3（WebGAL 的 playEffect 走 vocal 目录）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const LAME_SRC = require.resolve('lamejs/src/js/index.js').replace(/index\.js$/, '');
global.MPEGMode = require(LAME_SRC + 'MPEGMode.js');
global.Lame = require(LAME_SRC + 'Lame.js');
global.BitStream = require(LAME_SRC + 'BitStream.js');
const { Mp3Encoder } = require('lamejs');

const SR = 44100;
const OUT = 'D:/金陵1937：最后八天/game/vocal';

let sd = 20261204;
const rnd = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const noise = () => rnd() * 2 - 1;
const lp = (x, prev, a) => prev + a * (x - prev);
const hp = (x, prev, a) => a * (prev + x - (prev = x));

// 按目标峰值（dBFS）归一化，而不是固定 0.86
function encode(samples, name, targetPeakDb) {
  const target = Math.pow(10, targetPeakDb / 20);
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const k = peak > 0 ? target / peak : 1;
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] * k;
    pcm[i] = Math.max(-32767, Math.min(32767, Math.round(v * 32767)));
  }
  const enc = new Mp3Encoder(1, SR, 128);
  const chunks = [];
  const BLOCK = 1152;
  for (let i = 0; i < pcm.length; i += BLOCK) {
    const buf = enc.encodeBuffer(pcm.subarray(i, i + BLOCK));
    if (buf.length) chunks.push(Buffer.from(buf));
  }
  const tail = enc.flush();
  if (tail.length) chunks.push(Buffer.from(tail));
  const data = Buffer.concat(chunks);
  fs.writeFileSync(path.join(OUT, name), data);
  console.log(name, (data.length / 1024).toFixed(0) + 'KB', (pcm.length / SR).toFixed(2) + 's',
    'peak', targetPeakDb + 'dB');
}

/* ---------- 1. 空袭警报：手摇/电动警报器的升降长鸣 ---------- */
// 形态：基频在 210→590→210 Hz 之间以 5.2 秒为周期往复，
//       两个完整周期；叠加 2/3/4 次谐波与转子斩波调制，产生粗糙的「呜」、「呜」。
{
  const PERIOD = 5.2;
  const dur = PERIOD * 2 + 0.6;          // ≈ 11.0s
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  let phase = 0;
  let chopHp = 0, chopPrev = 0;
  let breathLp = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // 基频：余弦升降，头尾落在低频
    const cyc = (t % PERIOD) / PERIOD;
    const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * cyc);   // 0→1→0
    const f0 = 210 + 390 * k;

    // 相位积分（可变频，必须积分而不是直接 sin(2πf·t)）
    phase += (2 * Math.PI * f0) / SR;

    // 谐波：警报器的铜片泛音，偏亮但不刺
    let v = Math.sin(phase) * 0.62
      + Math.sin(phase * 2) * 0.24
      + Math.sin(phase * 3) * 0.11
      + Math.sin(phase * 4.02) * 0.05;

    // 转子斩波：转速越快，斩波越密，产生「a-a-a-a」的颤动
    const chopF = 34 + 26 * k;
    const chop = 0.82 + 0.18 * Math.sin(2 * Math.PI * chopF * t + phase * 0.06);
    v *= chop;

    // 机械风噪：带通噪声，随转速变化
    const x = noise();
    chopHp = x - chopPrev + 0.86 * chopHp;   // 高通
    chopPrev = x;
    breathLp = lp(chopHp, breathLp, 0.32);   // 再低通回中频
    v += breathLp * (0.10 + 0.10 * k);

    // 软饱和：让高次谐波自然长出，整体更"警报"而不爆
    v = Math.tanh(v * 1.5) * 0.82;

    // 起停包络：0.35s 淡入，0.7s 淡出
    const env = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.7);
    out[i] = v * env;
  }
  encode(out, 'sfx-alarm.mp3', -11.0);   // mean ≈ -16.7 dB，略低于 BGM 的 -15.3
}

/* ---------- 2. 远处爆炸（软化版） ---------- */
{
  const dur = 3.4;
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  let c1 = 0, c2 = 0;      // crack 的两级低通
  let b1 = 0, b2 = 0, b3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    // 极短 attack（12ms），避免"啪"的惊吓
    const atk = Math.min(1, t / 0.012);

    // 高频爆裂：几乎全被滤掉，只留一点"沙"的质感
    c1 = lp(noise(), c1, 0.30);
    c2 = lp(c1, c2, 0.45);
    const crack = c2 * 0.55 * Math.exp(-t * 16);

    // 中低频轰鸣：三级低通链，主能量在 80–260Hz
    b3 = lp(noise(), b3, 0.020);
    b2 = lp(b3, b2, 0.070);
    b1 = lp(b2, b1, 0.200);
    const body = b1 * 2.4 * Math.exp(-t * 1.5);

    // 下潜：55Hz 起，缓慢回落到 46Hz，增益压低
    const sub = Math.sin(2 * Math.PI * (55 - 9 * (1 - Math.exp(-t * 5))) * t)
      * Math.exp(-t * 1.7) * 0.42;

    // 长尾扩散
    const tail = b1 * 0.9 * Math.exp(-Math.max(0, t - 1.2) * 0.9);

    out[i] = (crack + body + sub + tail) * atk;
  }
  // 第三轮：再降 3.1 dB（≈30% 振幅），总攻那一下不再顶到前景
  encode(out, 'sfx-blast.mp3', -8.6);
}

console.log('done');
