#!/usr/bin/env node
/**
 * Writes public/sounds/booked.wav: SalonChalo's own "booked" chime, synthesised here (nothing sampled or copied).
 * Two bell notes a fifth apart (E6 → B6): a sine with two quiet overtones, a 10 ms strike and an exponential tail,
 * then a soft high sparkle. 44.1 kHz, 16-bit mono, ~1.5 s. Run: node scripts/make-chime.mjs
 */
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const LENGTH = 1.5;
const n = Math.round(RATE * LENGTH);
const out = new Float32Array(n);

function bell(freq, at, tail, gain) {
  const start = Math.round(at * RATE);
  for (let i = start; i < n; i++) {
    const t = (i - start) / RATE;
    const env = (t < 0.01 ? t / 0.01 : 1) * Math.exp((-t * 6.9) / tail); // ~-60 dB at `tail`
    const tone =
      Math.sin(2 * Math.PI * freq * t) +
      0.16 * Math.sin(2 * Math.PI * freq * 2 * t) +
      0.05 * Math.sin(2 * Math.PI * freq * 3 * t);
    out[i] += gain * env * tone;
  }
}

bell(1318.51, 0.0, 0.45, 0.42); // E6
bell(1975.53, 0.12, 1.25, 0.42); // B6
bell(3951.07, 0.13, 0.3, 0.05); // sparkle an octave above

const peak = Math.max(...out.map(Math.abs));
const data = Buffer.alloc(44 + n * 2);
data.write('RIFF', 0);
data.writeUInt32LE(36 + n * 2, 4);
data.write('WAVE', 8);
data.write('fmt ', 12);
data.writeUInt32LE(16, 16);
data.writeUInt16LE(1, 20); // PCM
data.writeUInt16LE(1, 22); // mono
data.writeUInt32LE(RATE, 24);
data.writeUInt32LE(RATE * 2, 28);
data.writeUInt16LE(2, 32);
data.writeUInt16LE(16, 34);
data.write('data', 36);
data.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) data.writeInt16LE(Math.round((out[i] / peak) * 0.8 * 32767), 44 + i * 2);

const file = fileURLToPath(new URL('../public/sounds/booked.wav', import.meta.url));
writeFileSync(file, data);
console.log(`wrote ${file} (${(data.length / 1024).toFixed(0)} KB)`);
