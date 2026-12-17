/**
 * 合成示范书的点火音效：npx tsx tools/generate-spell-sound.ts
 * 低通噪声的“呼”声加少量噼啪，单声道 16-bit WAV。固定随机种子，输出可复现。
 */
import { writeFileSync } from 'node:fs';

const OUTPUT = 'books/letters-in-the-forest/assets/audio/spell-cast.wav';
const RATE = 22050;
const DURATION = 1.3;
const PEAK = 0.6;

let seed = 20261217;
const random = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const count = Math.floor(RATE * DURATION);
const samples = new Float64Array(count);
let low = 0;
let lower = 0;
let crackle = 0;

for (let i = 0; i < count; i++) {
  const t = i / RATE;
  // 快速起势、缓慢衰减；结尾再淡出，避免爆音
  const attack = 1 - Math.exp(-t * 18);
  const decay = Math.exp(-t * 3.2);
  const tail = Math.min(1, (DURATION - t) / 0.15);

  // 截止频率先升后降，听感上是火焰“涨”起来
  const cutoff = 280 + 1500 * Math.exp(-(((t - 0.16) / 0.2) ** 2));
  const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / RATE);
  low += alpha * (random() * 2 - 1 - low);
  lower += alpha * (low - lower);

  if (t > 0.18 && random() < 0.0011) crackle = (random() * 2 - 1) * 0.5;
  crackle *= 0.965;

  const flutter = 1 + 0.18 * Math.sin(2 * Math.PI * 11 * t + 2 * Math.sin(2 * Math.PI * 3 * t));
  samples[i] = (lower * 2.4 * attack * flutter + crackle * 0.5) * decay * tail;
}

const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
const buffer = Buffer.alloc(44 + count * 2);
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + count * 2, 4);
buffer.write('WAVEfmt ', 8);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(1, 22);
buffer.writeUInt32LE(RATE, 24);
buffer.writeUInt32LE(RATE * 2, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(count * 2, 40);
samples.forEach((s, i) => buffer.writeInt16LE(Math.round((s / peak) * PEAK * 32767), 44 + i * 2));

writeFileSync(OUTPUT, buffer);
console.log(`${OUTPUT} ${(buffer.length / 1024).toFixed(1)} KB`);
