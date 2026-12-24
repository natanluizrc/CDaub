// Synthesizes the promo soundtrack + SFX (44.1kHz stereo) → WAV.
// Usage: node audio.js out.wav
// SFX are placed on the 46 s source timeline and mapped through timing.js (W); the music is
// laid out directly in output time so the groove keeps a steady beat across reading holds.
const fs = require('fs');
const { W, DURATION } = require('./timing.js').TIMING;
const SR = 44100, DUR = Math.ceil(DURATION * 10) / 10, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);   // sfx bus
const ML = new Float32Array(N), MR = new Float32Array(N); // music bus
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 12345; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const noise = () => rand() * 2 - 1;

function add(busL, busR, t0, len, fn, gain = 1, pan = 0) {
  const s0 = Math.floor(t0 * SR), n = Math.floor(len * SR);
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const k = s0 + i; if (k < 0 || k >= N) continue;
    const v = fn(i / SR, i);
    busL[k] += v * gl * 1.414; busR[k] += v * gr * 1.414;
  }
}
const sfx = (t0, len, fn, g, p) => add(L, R, W(t0), len, fn, g, p);   // source time
const mus = (t0, len, fn, g, p) => add(ML, MR, t0, len, fn, g, p);  // output time
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

// one-pole lowpass state factory
const lp = (fc) => { let y = 0; const a = 1 - Math.exp(-2 * Math.PI * fc / SR); return x => (y += a * (x - y)); };
const hp = (fc) => { const l = lp(fc); return x => x - l(x); };
const bp = (fc) => { const h = hp(fc * 0.7), l = lp(fc * 1.4); return x => l(h(x)); };

// ---------- instruments ----------
const tone = (f, len, { type = 'sine', a = 0.005, d = 0.3, g = 0.3, pan = 0, bus = sfx, t0, bend = 0 }) => {
  let ph = 0;
  bus(t0, len, (t) => {
    const ff = f * Math.pow(2, bend * t);
    ph += ff / SR; const p = ph % 1;
    let v = type === 'sine' ? Math.sin(2 * Math.PI * p)
      : type === 'tri' ? 4 * Math.abs(p - 0.5) - 1
      : type === 'saw' ? 2 * p - 1
      : p < 0.5 ? 1 : -1;
    return v * env(t, a, d) * Math.min(1, (len - t) * 50);
  }, g, pan);
};
const bell = (t0, f, g = 0.25, pan = 0) => {
  [[1, 1, 0.9], [2.0, 0.5, 0.5], [3.01, 0.3, 0.3], [4.17, 0.18, 0.2]].forEach(([m, a, d]) =>
    tone(f * m, 1.6, { t0, d, g: g * a, pan }));
};
const click = (t0, g = 0.5, pan = 0) => { const f = hp(1500); sfx(t0, 0.04, t => f(noise()) * Math.exp(-t / 0.006), g, pan); tone(1800, 0.05, { t0, d: 0.01, g: g * 0.4, pan }); };
const pop = (t0, f = 600, g = 0.4, pan = 0) => tone(f, 0.15, { t0, a: 0.001, d: 0.04, g, pan, bend: 3 });
const boing = (t0, f = 300, g = 0.35, pan = 0) => { let ph = 0; sfx(t0, 0.45, t => { ph += f * (1 + 0.5 * Math.sin(t * 40) * Math.exp(-t * 6)) * Math.pow(2, -t * 1.5) / SR; return Math.sin(2 * Math.PI * ph) * env(t, 0.002, 0.15); }, g, pan); };
const whoosh = (t0, len = 0.6, g = 0.35, up = true) => {
  let y1 = 0, y2 = 0;
  sfx(t0, len, t => {
    const x = t / len, fc = up ? 300 + 4000 * x * x : 4300 - 4000 * x;
    const a = 1 - Math.exp(-2 * Math.PI * fc / SR);
    y1 += a * (noise() - y1); y2 += a * (y1 - y2);
    return (y1 - y2) * 3 * Math.sin(Math.PI * x);
  }, g);
};
const woodClack = (t0, g = 0.25, pan = 0) => { const f = bp(1800 + rand() * 1500); sfx(t0, 0.06, t => f(noise()) * Math.exp(-t / 0.01), g, pan); tone(500 + rand() * 400, 0.05, { t0, d: 0.012, g: g * 0.5, pan }); };
const thud = (t0, g = 0.6) => tone(90, 0.35, { t0, a: 0.001, d: 0.1, g, bend: -2 });
const plink = (t0, f, g = 0.25, pan = 0) => tone(f, 0.4, { t0, type: 'tri', a: 0.001, d: 0.08, g, pan });
const crash = (t0, len = 2.0, g = 0.25) => { const f = hp(4000); sfx(t0, len, t => f(noise()) * Math.exp(-t / 0.5), g); };
const fanfare = (t0, notes, step, g = 0.18, hold = 0.5) => notes.forEach((m, i) => {
  const last = i === notes.length - 1, len = last ? hold + 0.6 : step * 1.2;
  [0, 0.06].forEach(det => tone(mtof(m) * (1 + det * 0.01), len, { t0: t0 + i * step, type: 'saw', a: 0.01, d: last ? 0.6 : 0.15, g: g * 0.5 }));
  tone(mtof(m - 12), len, { t0: t0 + i * step, type: 'square', a: 0.01, d: last ? 0.5 : 0.12, g: g * 0.25 });
});

// ---------- SCENE A — music box + globe (0–7.4) ----------
{
  const mel = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 76, 74];
  const eighth = 60 / 112 / 2;
  const jA = W(2.3), jB = W(2.6), jC = W(3.35), fA = W(6.6), fB = W(7.3);
  for (let i = 0, t = 0.2; t < fB; i++, t += eighth) {
    if (t > jB && t < jC) continue;                          // globe stuck → music stuck
    const slow = t > jA && t <= jB ? 1 - (t - jA) * 1.2 : 1;  // tape slow-down into the jam
    const fade = t > fA ? Math.max(0, 1 - (t - fA) / (fB - fA)) : 1;
    const f = mtof(mel[i % mel.length]) * slow;
    tone(f, 0.6, { t0: t, bus: mus, d: 0.25, g: 0.16 * fade, pan: (i % 2 ? 0.2 : -0.2) });
    tone(f * 2, 0.4, { t0: t, bus: mus, d: 0.12, g: 0.05 * fade });
    if (i % 4 === 0) tone(mtof(mel[i % mel.length] - 24) * slow, 0.8, { t0: t, bus: mus, type: 'tri', d: 0.4, g: 0.12 * fade });
  }
  // balls tumbling in the globe, slowing at the jam
  for (let t = 0.3; t < 2.3; t += 0.05 + rand() * 0.07) woodClack(t, 0.12, rand() * 1.2 - 0.6);
  thud(2.3, 0.7); woodClack(2.3, 0.4);
  // grinding/creak while jammed
  { let ph = 0; const f = lp(900); sfx(2.32, 1.0, t => { ph += (55 + 15 * Math.sin(t * 23)) / SR; const saw = 2 * (ph % 1) - 1; return f(saw + noise() * 0.3) * (0.6 + 0.4 * Math.sin(t * 70)) * Math.min(1, (1 - t) * 8); }, 0.22); }
  [2.55, 2.9, 3.15].forEach(t => tone(420 + rand() * 120, 0.18, { t0: t, type: 'saw', d: 0.06, g: 0.06, bend: -1 }));
  thud(3.3, 0.5); pop(3.3, 500, 0.5); boing(3.32, 260, 0.3);
  // ball rolling away (rumble with rotation ticks), panning right
  { const f = lp(300); sfx(3.35, 1.65, t => f(noise()) * (0.7 + 0.3 * Math.sin(t * 2 * Math.PI * 7)) * Math.sin(Math.PI * t / 1.65), 0.6, 0.6); }
  // beans: slide squeak + plinks as they fall off
  tone(900, 0.5, { t0: 3.7, type: 'tri', a: 0.1, d: 0.3, g: 0.05, bend: 1.2 });
  [0, 1, 2].forEach(i => { const t = 4.6 + i * 0.25; plink(t, 1500 + i * 220, 0.18, -0.5); plink(t + 0.12, 1200 + i * 180, 0.1, -0.6); plink(t + 0.22, 1700, 0.06, -0.7); });
  // shout bubbles
  boing(5.5, 340, 0.33, -0.3); boing(5.9, 280, 0.33, 0.3); boing(6.3, 230, 0.33, -0.2);
  [5.5, 5.9, 6.3].forEach(t => pop(t, 700, 0.25));
}

// ---------- SCENE B — transition + logo (7.4–10.9) ----------
whoosh(7.25, 0.6, 0.4, true);
for (let i = 0; i < 22; i++) pop(7.5 + rand() * 0.9, 500 + rand() * 900, 0.14, rand() * 1.6 - 0.8);
tone(mtof(67), 0.3, { t0: 8.0, type: 'tri', d: 0.15, g: 0.18 }); tone(mtof(72), 0.5, { t0: 8.22, type: 'tri', d: 0.3, g: 0.18 }); // "hm?"
// riser into the logo
{ let ph = 0; mus(W(8.4), 1.1, t => { ph += (200 + 900 * t * t) / SR; return (2 * (ph % 1) - 1) * (t / 1.1) * 0.5; }, 0.12); }
whoosh(8.9, 0.6, 0.25, true);
[60, 64, 67, 72, 76].forEach((m, i) => tone(mtof(m), 1.6, { t0: W(9.5) + i * 0.015, type: 'saw', a: 0.005, d: 0.6, g: 0.07, bus: mus }));
bell(9.5, mtof(84), 0.22); crash(9.5, 1.5, 0.12); thud(9.5, 0.5);

// ---------- groove (10.8–40) ----------
const BPM = 124, BEAT = 60 / BPM, BAR = BEAT * 4, G0 = W(10.8);
const PROG = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]]; // C G Am F
const kick = t0 => { let ph = 0; mus(t0, 0.35, t => { ph += (50 + 120 * Math.exp(-t * 30)) / SR; return Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.12); }, 0.55); };
const clap = t0 => { const f = bp(1500); mus(t0, 0.2, t => f(noise()) * (Math.exp(-t / 0.05) + (t < 0.03 ? 0.5 : 0)), 0.35); };
const hat = (t0, g = 0.09) => { const f = hp(7000); mus(t0, 0.06, t => f(noise()) * Math.exp(-t / 0.015), g, 0.25); };
const END = W(45.3);
for (let bar = 0; G0 + bar * BAR < END; bar++) {
  const b0 = G0 + bar * BAR, [root, ch] = PROG[bar % 4];
  const sparse = (b0 >= W(26.6) && b0 < W(27.6)) || b0 >= W(39.9);
  for (let k = 0; k < 4; k++) {
    const t = b0 + k * BEAT; if (t >= END) break;
    if (!sparse) kick(t);
    if (k % 2 === 1) clap(t);
    hat(t + BEAT / 2); hat(t + BEAT / 4, 0.035); hat(t + 3 * BEAT / 4, 0.035);
    // bass: root, octave bounce
    tone(mtof(root - 12 + (k % 2 ? 12 : 0)), BEAT * 0.45, { t0: t + BEAT / 2, type: 'square', a: 0.003, d: 0.12, g: 0.07, bus: mus });
    tone(mtof(root - 12), BEAT * 0.4, { t0: t, type: 'tri', a: 0.003, d: 0.2, g: 0.18, bus: mus });
    // chord stabs on the offbeat
    ch.forEach((m, j) => tone(mtof(m), BEAT * 0.4, { t0: t + BEAT / 2, type: 'saw', a: 0.004, d: 0.09, g: 0.028, bus: mus, pan: (j - 1) * 0.4 }));
  }
  // lead hook every other bar in the second half
  if (b0 > W(18.5) && bar % 2 === 1) [79, 76, 79, 81].forEach((m, i) => tone(mtof(m), BEAT * 0.5, { t0: b0 + i * BEAT * 0.5, type: 'tri', d: 0.12, g: 0.07, bus: mus, pan: 0.3 }));
}
crash(10.8, 1.5, 0.12);
// final hit + tail
[48, 60, 64, 67, 72].forEach(m => tone(mtof(m), 1.4, { t0: END, type: 'saw', d: 0.5, g: 0.06, bus: mus }));
kick(END); crash(45.3, 1.2, 0.15); bell(45.3, mtof(84), 0.18);

// ---------- SCENE C — host draws ----------
whoosh(10.75, 0.6, 0.3, true); whoosh(11.45, 0.7, 0.3, false); click(12.2, 0.25);
[12.6, 16.1].forEach(t => click(t, 0.5, 0.3));
[[12.7, 14.3, 37], [16.2, 17.4, 12]].forEach(([a, b]) => {
  for (let t = a + 0.05, step = 0.05; t < b - 0.05; t += step, step *= 1.04) woodClack(t, 0.09, rand() - 0.5); // spinning ticks (slowing)
  bell(b, mtof(84), 0.28); pop(b, 900, 0.3); plink(b + 0.08, mtof(91), 0.12);
});

// ---------- SCENE D/E — guest card ----------
whoosh(18.55, 0.6, 0.3, true);
[19.4, 20.0, 20.6].forEach((t, i) => tone(mtof(76 + i * 2), 0.3, { t0: t, d: 0.08, g: 0.16 }));
click(21.35, 0.5, 0.3);
[72, 76, 79].forEach((m, i) => plink(21.4 + i * 0.03, mtof(m), 0.16));
const SCALE = [72, 74, 76, 77, 79, 81, 83, 84, 86];
SCALE.forEach((m, i) => { const t = 22.62 + i * 0.32; click(t, 0.25, 0.3); plink(t, mtof(m), 0.18, -0.1 + i * 0.03); });
fanfare(24.62, [72, 76, 79, 84], 0.09, 0.2, 0.3); crash(24.62, 1.0, 0.08);   // LINE!
for (let i = 0; i < 12; i++) plink(26.15 + i * 0.05, mtof(76 + i * 1.5), 0.12, Math.sin(i) * 0.4);
const BINGO_AT = 26.9;
fanfare(BINGO_AT, [67, 72, 76, 79, 76, 84], 0.11, 0.24, 0.9); crash(BINGO_AT, 2.4, 0.22); thud(BINGO_AT, 0.6);
for (let i = 0; i < 70; i++) pop(BINGO_AT + 0.1 + rand() * 1.9, 1200 + rand() * 2000, 0.05, rand() * 1.8 - 0.9); // confetti crackle
click(26.15, 0.4, 0.3); click(28.6, 0.45, 0); whoosh(28.75, 0.4, 0.22, true); pop(28.9, 700, 0.3);                         // ranking
[0, 1, 2, 3].forEach(i => { const t = 29.3 + i * 0.15; tone(mtof(72 + i * 4), 0.9, { t0: t, type: 'tri', a: 0.02, d: 0.3, g: 0.1, bend: 0.4 }); });
bell(30.2, mtof(88), 0.12);

// ---------- SCENE F — CTA ----------
whoosh(32.0, 0.5, 0.3, true);
pop(32.4, 650, 0.35); boing(32.42, 420, 0.18);
[33.1, 33.8, 34.5].forEach((t, i) => { whoosh(t - 0.1, 0.35, 0.18, false); plink(t + 0.25, mtof(76 + i * 3), 0.16); });
bell(35.4, mtof(84), 0.3); bell(35.55, mtof(91), 0.18); crash(35.4, 1.2, 0.08);
tone(mtof(79), 0.5, { t0: 36.2, d: 0.2, g: 0.08 });
bell(36.8, mtof(79), 0.18);

// ---------- SCENE G — QR ----------
whoosh(39.8, 0.5, 0.3, true); pop(40.2, 650, 0.3); boing(40.22, 380, 0.15);
bell(40.5, mtof(84), 0.28); bell(40.62, mtof(88), 0.16); bell(40.74, mtof(91), 0.14);
for (let i = 0; i < 14; i++) pop(40.55 + i * 0.04, 1600 + i * 120, 0.04, Math.sin(i) * 0.6);
plink(41.1, mtof(79), 0.18); bell(41.6, mtof(79), 0.16);
[60, 64, 67, 71].forEach(m => tone(mtof(m), W(45.3) - W(40.3), { t0: W(40.3), type: 'tri', a: 0.8, d: 4.0, g: 0.035, bus: mus }));

// ---------- mix ----------
// duck music under the big moments
const DUCK = [[24.6, 25.4, 0.6], [26.85, 28.6, 0.45], [35.35, 36.0, 0.7]].map(([a, b, amt]) => [W(a), W(b), amt]);
const duck = t => { let d = 1; for (const [a, b, amt] of DUCK) if (t > a - 0.05 && t < b) d = Math.min(d, amt); return d; };
const outL = new Float32Array(N), outR = new Float32Array(N);
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR, fadeOut = t > DUR - 0.6 ? Math.max(0, (DUR - t) / 0.6) : 1, fadeIn = Math.min(1, t / 0.05);
  const d = duck(t) * 0.85;
  outL[i] = (L[i] + ML[i] * d) * fadeOut * fadeIn; outR[i] = (R[i] + MR[i] * d) * fadeOut * fadeIn;
  peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
}
const norm = 0.89 / peak * 1.4; // push a bit then soft-clip
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
const sc = x => Math.tanh(x * norm) * 0.95;
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(sc(outL[i]) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(sc(outR[i]) * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'promo.wav', buf);
console.log('peak', peak.toFixed(3), 'wrote', process.argv[2]);
