// Synthesizes the sound effects of the Games made without recorded sounds, as mono 16-bit WAV:
//   node scripts/sfx.mjs [caro|ca-ngua|hai-chien|co-vua|co-tuong|co-dam|bai-cao|mau-binh|mat-chuoc|trung-thu|bom-nguyen-to|dat-bom|tien-len|ban-trung|banh-mi|vua-lua|cup-dien|gach-bong|noi-thu|do-san-ho|phao-hoa|trau-ve-chuong|dan-kien|dao-xuyen-dao|bai-giu-xe|mua-roi-bong|vot-rac|tam-quoc-sat|o-an-quan|rao-lang|xuc-xac-noi-doi|thuong-hoi-ngoc|son-mai|sudoku|thuoc-bac|tim-cun]     (no argument: all of them)
// Every sound is built from noise, oscillators, envelopes, filters and a small room reverb, so a
// sound changes by editing its recipe below and running the script again.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const RATE = 44100;

/** A seeded random source, so the files only change when a recipe does. */
function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

const buffer = (seconds) => new Float32Array(Math.ceil(seconds * RATE));

/** Adds `b` into `a` from `at` seconds, times `gain`. */
function mix(a, b, at = 0, gain = 1) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < b.length && start + i < a.length; i++) a[start + i] += b[i] * gain;
  return a;
}

/** An envelope: attack, then exponential decay with time constant `decay`. */
function env(out, attack, decay, hold = 0) {
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const g =
      t < attack ? t / attack : t < attack + hold ? 1 : Math.exp(-(t - attack - hold) / decay);
    out[i] *= g;
  }
  return out;
}

function noise(seconds, seed = 1) {
  const r = random(seed);
  const out = buffer(seconds);
  for (let i = 0; i < out.length; i++) out[i] = r();
  return out;
}

/** An oscillator whose frequency follows `freq(t)` (Hz); `shape` sine, tri, square or saw. */
function osc(seconds, freq, shape = 'sine') {
  const out = buffer(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (typeof freq === 'function' ? freq(t) : freq) / RATE;
    const p = phase % 1;
    out[i] =
      shape === 'sine'
        ? Math.sin(2 * Math.PI * p)
        : shape === 'tri'
          ? 4 * Math.abs(p - 0.5) - 1
          : shape === 'square'
            ? p < 0.5
              ? 1
              : -1
            : 2 * p - 1;
  }
  return out;
}

/** A biquad filter (RBJ): `type` lowpass, highpass or bandpass; `freq` may follow time. */
function biquad(input, type, freq, q = Math.SQRT1_2) {
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const f = typeof freq === 'function' ? freq(i / RATE) : freq;
    const w = (2 * Math.PI * Math.min(f, RATE * 0.45)) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const cos = Math.cos(w);
    let b0;
    let b1;
    let b2;
    if (type === 'lowpass') {
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = (1 - cos) / 2;
    } else if (type === 'highpass') {
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = (1 + cos) / 2;
    } else {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    }
    const a0 = 1 + alpha;
    const a1 = -2 * cos;
    const a2 = 1 - alpha;
    const x = input[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** A small Schroeder reverb: `wet` of the result is the room. */
function reverb(input, { size = 1, wet = 0.25, tail = 1.2 } = {}) {
  const out = new Float32Array(input.length + Math.round(tail * RATE));
  out.set(input);
  const combs = [1557, 1617, 1491, 1422].map((n) => Math.round(n * size));
  const wetBuf = new Float32Array(out.length);
  for (const delay of combs) {
    const line = new Float32Array(delay);
    let k = 0;
    for (let i = 0; i < out.length; i++) {
      const y = line[k];
      line[k] = out[i] + y * 0.8;
      wetBuf[i] += y / combs.length;
      k = (k + 1) % delay;
    }
  }
  for (const delay of [225, 556]) {
    const line = new Float32Array(delay);
    let k = 0;
    for (let i = 0; i < wetBuf.length; i++) {
      const buf = line[k];
      const y = -wetBuf[i] + buf;
      line[k] = wetBuf[i] + buf * 0.5;
      wetBuf[i] = y;
      k = (k + 1) % delay;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i] * (1 - wet) + wetBuf[i] * wet;
  return out;
}

/** Soft clipping, for weight. */
const drive = (input, amount) => input.map((x) => Math.tanh(x * amount) / Math.tanh(amount));

/** Scales to `peak` and fades out the last `fade` seconds, cutting trailing silence. */
function finish(input, peak = 0.85, fade = 0.08) {
  let max = 0;
  for (const x of input) max = Math.max(max, Math.abs(x));
  let end = input.length;
  while (end > 1 && Math.abs(input[end - 1]) < max * 0.004) end--;
  const out = input.slice(0, end);
  const g = max ? peak / max : 1;
  const n = Math.round(fade * RATE);
  for (let i = 0; i < out.length; i++) {
    const tail = out.length - i;
    out[i] *= g * (tail < n ? tail / n : 1);
  }
  return out;
}

function wav(path, samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(resolve(ROOT, path), Buffer.concat([head, data]));
  console.log(`wrote ${path} (${(samples.length / RATE).toFixed(2)} s)`);
}

/** A boom: a falling sine thump under a burst of low noise. */
function boom(seconds, { from = 120, to = 38, body = 0.35, seed = 3, bright = 900 } = {}) {
  const thump = env(
    osc(seconds, (t) => to + (from - to) * Math.exp(-t * 9)),
    0.004,
    body,
  );
  const rumble = env(
    biquad(noise(seconds, seed), 'lowpass', (t) => 200 + bright * Math.exp(-t * 6)),
    0.003,
    body * 0.9,
  );
  return drive(mix(mix(buffer(seconds), thump, 0, 1), rumble, 0, 0.9), 2.2);
}

/** A splash: bright noise falling in pitch, with droplets. */
function splash(seconds, seed = 5) {
  const out = env(
    biquad(noise(seconds, seed), 'bandpass', (t) => 2600 * Math.exp(-t * 2.2) + 300, 0.8),
    0.01,
    0.28,
  );
  const r = random(seed + 9);
  for (let i = 0; i < 14; i++) {
    const at = 0.08 + Math.abs(r()) * (seconds * 0.6);
    const f = 900 + Math.abs(r()) * 1800;
    const drop = env(
      osc(0.06, (t) => f + t * 6000),
      0.001,
      0.015,
    );
    mix(out, drop, at, 0.12);
  }
  return out;
}

/** A bell-like tone: a few inharmonic partials decaying. */
function bell(freq, seconds, decay = 0.6) {
  const out = buffer(seconds);
  for (const [ratio, gain] of [
    [1, 1],
    [2.01, 0.45],
    [2.98, 0.22],
    [4.1, 0.1],
  ]) {
    mix(out, env(osc(seconds, freq * ratio), 0.003, decay / ratio), 0, gain);
  }
  return out;
}

/** A knock on wood or stone: a short resonant ping over a click. */
function knock(freq, { q = 9, decay = 0.05, click = 0.4, seed = 11, seconds = 0.25 } = {}) {
  const hit = env(noise(seconds, seed), 0.0005, 0.004);
  const body = env(biquad(noise(seconds, seed + 1), 'bandpass', freq, q), 0.0008, decay);
  const tone = env(osc(seconds, freq), 0.0008, decay * 0.8);
  return mix(mix(mix(buffer(seconds), hit, 0, click), body, 0, 1.6), tone, 0, 0.5);
}

/** Notes one after another as bells: `[semitones from root, at seconds]`. */
function arpeggio(root, notes, seconds, decay = 0.7) {
  const out = buffer(seconds);
  for (const [semi, at, gain = 1] of notes) {
    mix(out, bell(root * 2 ** (semi / 12), seconds - at, decay), at, gain);
  }
  return out;
}

/** Vớt Rác Biển: wet pops into a hose, a whirl, a boat's horn, and marimba for what comes back. */
function seaSweep() {
  const open = (out, wet = 0.18) => reverb(out, { wet, size: 1.1, tail: 0.8 });
  /** A bubble: a tone that rises as it bursts. */
  const bubble = (seconds, from, to, decay) =>
    env(
      osc(seconds, (t) => from + (to - from) * (1 - Math.exp(-t * 32))),
      0.002,
      decay,
    );
  /** A wooden bar: the tone, its fourth, and the mallet. */
  const bar = (freq, seconds, decay = 0.28) => {
    const out = mix(buffer(seconds), env(osc(seconds, freq), 0.002, decay), 0, 1);
    mix(out, env(osc(seconds, freq * 3.95), 0.001, decay * 0.22), 0, 0.3);
    return mix(out, env(biquad(noise(seconds, 5), 'bandpass', 1900, 1.4), 0.0005, 0.007), 0, 0.5);
  };
  const tune = (root, notes, seconds, decay) => {
    const out = buffer(seconds);
    for (const [semi, at, gain = 1] of notes)
      mix(out, bar(root * 2 ** (semi / 12), seconds - at, decay), at, gain);
    return out;
  };
  const honk = (seconds, freq, hold) => {
    const out = buffer(seconds);
    for (const [ratio, gain] of [
      [1, 1],
      [1.26, 0.8],
      [0.5, 0.6],
    ])
      mix(out, env(osc(seconds, freq * ratio, 'saw'), 0.05, 0.12, hold), 0, gain * 0.4);
    return biquad(out, 'lowpass', 1100);
  };
  const wash = (seconds, seed, freq, decay) =>
    env(biquad(noise(seconds, seed), 'bandpass', freq, 0.7), 0.05, decay);
  return {
    pop: () =>
      finish(mix(bubble(0.13, 330, 760, 0.03), wash(0.13, 3, 2200, 0.012), 0, 0.25), 0.6, 0.03),
    gulp: () => {
      const out = bubble(0.3, 130, 330, 0.07);
      mix(out, bubble(0.16, 260, 560, 0.035), 0.08, 0.6);
      return finish(mix(out, wash(0.3, 8, 900, 0.05), 0, 0.5), 0.75, 0.05);
    },
    clang: () => {
      const out = buffer(0.7);
      for (const [f, gain, decay] of [
        [310, 1, 0.12],
        [743, 0.6, 0.09],
        [1190, 0.35, 0.06],
        [1817, 0.2, 0.04],
      ])
        mix(out, env(osc(0.7, f), 0.001, decay), 0, gain);
      mix(out, bubble(0.4, 90, 210, 0.1), 0, 1.2);
      return finish(open(out, 0.14), 0.7);
    },
    full: () =>
      finish(
        open(
          mix(
            tune(
              262,
              [
                [7, 0],
                [2, 0.13],
              ],
              0.6,
              0.12,
            ),
            honk(0.4, 120, 0.12),
            0,
            0.5,
          ),
        ),
      ),
    coin: () => {
      const out = env(osc(0.3, 1480), 0.001, 0.05);
      mix(out, env(osc(0.28, 2217), 0.001, 0.07), 0.03, 0.7);
      return finish(out, 0.5);
    },
    ready: () =>
      finish(
        open(
          tune(
            523.25,
            [
              [0, 0],
              [7, 0.08],
              [12, 0.16],
            ],
            0.8,
            0.16,
          ),
          0.3,
        ),
        0.6,
      ),
    swirl: () => {
      const seconds = 3.4;
      const out = biquad(
        noise(seconds, 21),
        'bandpass',
        (t) => 320 + 260 * Math.min(1, t * 2.4) + 240 * Math.sin(t * t * 1.5 + t * 9),
        1.3,
      );
      mix(out, biquad(noise(seconds, 22), 'lowpass', 190), 0, 1.6);
      return finish(env(out, 0.25, 0.4, 2.1), 0.75, 0.3);
    },
    back: () => {
      const notes = [
        [0, 0],
        [4, 0.11],
        [7, 0.22],
        [12, 0.33],
        [16, 0.5, 0.8],
      ];
      return finish(open(mix(tune(392, notes, 1.5, 0.3), splash(0.8, 31), 0.05, 0.4), 0.28), 0.8);
    },
    find: () => {
      const notes = [
        [0, 0.1],
        [5, 0.2],
        [9, 0.3],
        [12, 0.42],
      ];
      const out = mix(arpeggio(587.33, notes, 1.5, 0.4), splash(0.6, 12), 0, 0.8);
      return finish(open(out, 0.3), 0.7);
    },
    freed: () => {
      const out = mix(buffer(1.6), splash(1.1, 44), 0, 1);
      mix(out, knock(520, { decay: 0.05, seed: 6 }), 0, 0.9);
      return finish(
        open(
          mix(
            out,
            tune(
              440,
              [
                [0, 0],
                [7, 0.12],
                [14, 0.24],
              ],
              1.3,
              0.3,
            ),
            0.2,
            0.8,
          ),
          0.25,
        ),
      );
    },
    letter: () => {
      const out = mix(buffer(1.7), bubble(0.2, 420, 980, 0.04), 0, 1);
      return finish(
        open(
          mix(
            out,
            arpeggio(
              659.25,
              [
                [0, 0],
                [3, 0.2],
                [7, 0.4],
                [10, 0.62],
              ],
              1.5,
              0.45,
            ),
            0.15,
            0.7,
          ),
          0.35,
        ),
        0.7,
      );
    },
    open: () => {
      const out = mix(buffer(1.9), honk(0.9, 175, 0.4), 0, 0.7);
      return finish(
        open(
          mix(
            out,
            tune(
              349.23,
              [
                [0, 0],
                [7, 0.14],
                [12, 0.28],
                [16, 0.42],
              ],
              1.4,
              0.35,
            ),
            0.4,
            0.8,
          ),
          0.25,
        ),
        0.8,
      );
    },
    clear: () => {
      const notes = [
        [0, 0],
        [4, 0.12],
        [7, 0.24],
        [12, 0.36],
        [7, 0.54],
        [12, 0.66],
        [16, 0.78],
        [19, 0.96],
        [24, 0.96, 0.7],
        [12, 0.96, 0.7],
      ];
      return finish(
        open(mix(tune(349.23, notes, 2.4, 0.42), wash(2.4, 71, 1300, 0.7), 0.1, 0.35), 0.3),
        0.85,
      );
    },
    bump: () => {
      const out = mix(buffer(0.4), knock(170, { decay: 0.07, q: 4, seed: 9, seconds: 0.35 }), 0, 1);
      return finish(mix(out, wash(0.35, 14, 700, 0.06), 0.01, 0.5), 0.8);
    },
    buy: () => {
      const out = buffer(0.6);
      for (let i = 0; i < 4; i++)
        mix(
          out,
          knock(900 + i * 90, { decay: 0.012, seed: 30 + i, seconds: 0.08 }),
          i * 0.035,
          0.6,
        );
      return finish(open(mix(out, bar(784, 0.42, 0.14), 0.15, 0.8), 0.15), 0.65);
    },
    horn: () => finish(open(honk(1.3, 138, 0.75), 0.25), 0.75, 0.2),
    page: () =>
      finish(
        env(
          biquad(noise(0.24, 52), 'bandpass', (t) => 1500 + 5200 * t, 0.9),
          0.05,
          0.05,
        ),
        0.4,
      ),
    no: () => finish(env(biquad(osc(0.2, 146, 'square'), 'lowpass', 640), 0.005, 0.06), 0.4),
  };
}

/** Đào Xuyên Đảo: spadefuls, stones, brass bells for ore, and booms in a deep shaft. */
function digging() {
  const cave = (out, wet = 0.2, tail = 0.7) => reverb(out, { wet, size: 1.3, tail });
  const thud = (seconds, from, to, decay, seed, bright) =>
    mix(
      env(
        osc(seconds, (t) => to + (from - to) * Math.exp(-t * 45)),
        0.001,
        decay,
      ),
      env(biquad(noise(seconds, seed), 'lowpass', bright), 0.001, decay * 0.8),
      0,
      0.9,
    );
  /** Pebbles falling one after another. */
  const pebbles = (seconds, n, freq, seed) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < n; i++) {
      const at = Math.abs(r()) ** 1.6 * seconds * 0.75;
      mix(
        out,
        knock(freq * (1 + r() * 0.4), { q: 5, decay: 0.012, seed: seed + i, seconds: 0.08 }),
        at,
        0.7 * (1 - at / seconds),
      );
    }
    return out;
  };
  const tune = (root, notes, seconds, decay = 0.4) => arpeggio(root, notes, seconds, decay);
  return {
    coin: () =>
      finish(
        tune(
          1174.7,
          [
            [0, 0, 0.8],
            [5, 0.045],
          ],
          0.4,
          0.1,
        ),
        0.34,
      ),
    rich: () =>
      finish(
        cave(
          tune(
            880,
            [
              [0, 0],
              [4, 0.05],
              [7, 0.1],
              [12, 0.15, 1.1],
            ],
            0.9,
            0.22,
          ),
          0.2,
          0.5,
        ),
        0.46,
      ),
    crystal: () =>
      finish(
        cave(
          mix(
            bell(783.99, 0.8, 0.26),
            env(biquad(noise(0.1, 1615), 'highpass', 5200), 0.001, 0.014),
            0,
            0.5,
          ),
          0.26,
          0.6,
        ),
        0.42,
      ),
    puff: () => {
      const out = boom(0.6, { from: 210, to: 60, body: 0.12, seed: 1627, bright: 1700 });
      mix(
        out,
        env(
          biquad(noise(0.5, 1628), 'bandpass', (t) => 2400 - t * 3200, 0.9),
          0.01,
          0.1,
        ),
        0,
        0.5,
      );
      return finish(out, 0.55);
    },
    boon: () =>
      finish(
        cave(
          tune(
            523.25,
            [
              [0, 0],
              [7, 0.08],
              [12, 0.16],
              [16, 0.24],
              [19, 0.32, 1.1],
            ],
            1.3,
            0.36,
          ),
          0.26,
        ),
        0.55,
      ),
    relic: () =>
      finish(
        cave(
          tune(
            659.25,
            [
              [0, 0],
              [3, 0.14],
              [10, 0.28],
              [15, 0.46, 1.1],
              [12, 0.7, 0.8],
            ],
            1.9,
            0.55,
          ),
          0.34,
          1,
        ),
        0.55,
      ),
    layer: () => {
      const out = buffer(2);
      mix(out, boom(1.3, { from: 110, to: 32, body: 0.34, seed: 1641, bright: 1300 }), 0, 0.75);
      mix(out, pebbles(1, 20, 700, 1642), 0.08, 0.4);
      mix(
        out,
        tune(
          261.63,
          [
            [0, 0.12],
            [7, 0.24],
            [12, 0.36],
            [16, 0.52, 1.2],
          ],
          1.7,
          0.6,
        ),
        0.05,
        0.75,
      );
      return finish(cave(out, 0.26, 1), 0.72);
    },
    low: () => finish(thud(0.24, 130, 62, 0.06, 1645, 500), 0.6),
    munch: () => {
      const out = buffer(0.42);
      for (const [i, at] of [0, 0.11, 0.21].entries()) {
        const bite = env(
          biquad(noise(0.1, 1701 + i), 'bandpass', (t) => 1500 - t * 9000 - i * 160, 1.6),
          0.002,
          0.026,
        );
        mix(out, bite, at, 1 - i * 0.15);
        mix(out, thud(0.12, 170 - i * 18, 80, 0.025, 1705 + i, 600), at, 0.5);
      }
      return finish(out, 0.5);
    },
    thwack: () =>
      finish(
        mix(
          thud(0.22, 260, 90, 0.045, 1711, 900),
          env(biquad(noise(0.08, 1712), 'bandpass', 2300, 1.2), 0.001, 0.014),
          0,
          0.6,
        ),
        0.6,
      ),
    clang: () =>
      finish(
        mix(
          bell(1318.5, 0.5, 0.1),
          knock(2100, { q: 18, decay: 0.05, click: 0.6, seed: 1715 }),
          0,
          0.8,
        ),
        0.42,
      ),
    squeal: () => {
      const out = buffer(0.6);
      const cry = env(
        osc(0.34, (t) => 1250 + Math.sin(t * 95) * 130 - t * 2300, 'tri'),
        0.008,
        0.1,
      );
      mix(out, cry, 0, 0.55);
      mix(out, boom(0.5, { from: 240, to: 60, body: 0.1, seed: 1721, bright: 1500 }), 0.12, 0.8);
      return finish(cave(out, 0.14, 0.4), 0.55);
    },
    bite: () => {
      const out = buffer(0.55);
      mix(out, thud(0.2, 330, 110, 0.05, 1731, 1500), 0, 0.9);
      for (let i = 0; i < 5; i++)
        mix(out, bell(1568 - i * 190, 0.25, 0.05), 0.05 + i * 0.055, 0.45);
      return finish(out, 0.56);
    },
    buy: () =>
      finish(
        mix(
          knock(520, { q: 6, decay: 0.03, seed: 1668 }),
          tune(
            698.46,
            [
              [0, 0],
              [7, 0.06],
            ],
            0.4,
            0.13,
          ),
          0.02,
          0.7,
        ).slice(0, Math.round(0.45 * RATE)),
        0.46,
      ),
    tool: () => {
      const out = buffer(1.7);
      for (const at of [0, 0.16])
        mix(out, knock(1900, { q: 22, decay: 0.09, click: 0.5, seed: 1680 + at * 50 }), at, 0.7);
      mix(
        out,
        tune(
          392,
          [
            [0, 0],
            [4, 0.09],
            [7, 0.18],
            [12, 0.27],
            [16, 0.42, 1.2],
          ],
          1.3,
          0.5,
        ),
        0.3,
        1,
      );
      return finish(cave(out, 0.26, 0.8), 0.62);
    },
    no: () => {
      const out = buffer(0.24);
      mix(out, thud(0.12, 200, 150, 0.03, 1685, 700), 0, 0.8);
      mix(out, thud(0.12, 160, 110, 0.03, 1686, 700), 0.085, 0.8);
      return finish(out, 0.4);
    },
    through: () => {
      const out = buffer(3.4);
      mix(out, boom(2.4, { from: 170, to: 26, body: 0.7, seed: 1694, bright: 2600 }), 0, 1);
      mix(out, boom(1.6, { from: 120, to: 30, body: 0.4, seed: 1695 }), 0.35, 0.6);
      mix(
        out,
        tune(
          261.63,
          [
            [0, 0.6],
            [7, 0.75],
            [12, 0.9],
            [16, 1.05],
            [19, 1.2],
            [24, 1.4, 1.3],
          ],
          2.7,
          1,
        ),
        0.1,
        0.9,
      );
      return finish(cave(out, 0.32, 1.4), 0.88);
    },
  };
}

/** Gạch Bông: cement tiles knocked into mortar, slid over each other, and small bells for flowers. */
function tiling() {
  /** Cement on cement: a dull clack with a little ring of its own. */
  const clack = (freq, seed, seconds = 0.2) =>
    mix(
      knock(freq, { q: 5, decay: 0.022, click: 0.5, seed, seconds }),
      env(osc(seconds, freq * 2.7), 0.0008, 0.03),
      0,
      0.16,
    );
  /** The wet thud of the bed under it. */
  const bed = (seconds, seed) =>
    mix(
      env(
        osc(seconds, (t) => 92 + 70 * Math.exp(-t * 50)),
        0.002,
        0.05,
      ),
      env(biquad(noise(seconds, seed), 'lowpass', 520), 0.002, 0.035),
      0,
      0.8,
    );
  const scrape = (seconds, seed, freq) =>
    env(biquad(noise(seconds, seed), 'bandpass', freq, 1.4), 0.02, seconds * 0.22);
  return {
    pick: () => {
      const out = buffer(0.16);
      mix(out, scrape(0.16, 701, 2300), 0, 0.5);
      mix(out, clack(880, 702, 0.14), 0.02, 0.5);
      return finish(out, 0.3);
    },
    no: () => {
      const out = buffer(0.28);
      mix(out, clack(300, 713), 0, 0.8);
      mix(out, clack(270, 714), 0.09, 0.8);
      return finish(biquad(out, 'lowpass', 1500), 0.42);
    },
    hint: () =>
      finish(
        reverb(
          mix(
            arpeggio(
              587.33,
              [
                [0, 0],
                [7, 0.09],
              ],
              0.9,
              0.22,
            ),
            bed(0.3, 716),
            0.16,
            1.1,
          ),
          { wet: 0.22, tail: 0.6 },
        ),
        0.5,
      ),
    fill: () => {
      const out = buffer(0.85);
      for (let i = 0; i < 12; i++)
        mix(out, clack(760 + ((i * 5) % 7) * 46, 740 + i, 0.12), i * 0.055, 0.4 + (i % 3) * 0.1);
      return finish(reverb(out, { wet: 0.15, size: 0.6, tail: 0.3 }), 0.36);
    },
    flower: () => finish(reverb(arpeggio(783.99, [[0, 0]], 0.9, 0.24), { wet: 0.28 }), 0.42),
    house: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [0, 0],
              [4, 0.13],
              [7, 0.26],
              [9, 0.39],
              [12, 0.52, 1.2],
              [7, 0.52, 0.5],
            ],
            2.2,
            0.7,
          ),
          { wet: 0.3 },
        ),
        0.6,
      ),
  };
}

/** Nối Thú Chợ Nổi: bamboo keys that climb with every pair in a row, a buffalo horn, and the river. */
function floatingMarket() {
  /** A key of a bamboo xylophone (đàn t'rưng). */
  const key = (freq, seconds = 0.5, seed = 801) => {
    const out = buffer(seconds);
    mix(out, env(osc(seconds, freq), 0.0012, 0.15), 0, 1);
    mix(out, env(osc(seconds, freq * 2.76), 0.0008, 0.035), 0, 0.32);
    mix(out, env(osc(seconds, freq * 5.4), 0.0005, 0.012), 0, 0.16);
    mix(out, knock(freq * 1.5, { q: 4, decay: 0.012, click: 0.35, seed, seconds: 0.08 }), 0, 0.4);
    return out;
  };
  const tune = (root, notes, seconds) => {
    const out = buffer(seconds);
    notes.forEach(([semi, at, gain = 1], i) => {
      mix(out, key(root * 2 ** (semi / 12), 0.7, 810 + i), at, gain);
    });
    return out;
  };
  return {
    pick: () =>
      finish(knock(1150, { q: 7, decay: 0.02, click: 0.25, seed: 821, seconds: 0.14 }), 0.3),
    no: () => {
      const out = buffer(0.3);
      mix(out, knock(250, { q: 5, decay: 0.04, seed: 823 }), 0, 1);
      mix(out, knock(215, { q: 5, decay: 0.04, seed: 824 }), 0.09, 1);
      return finish(biquad(out, 'lowpass', 1300), 0.42);
    },
    link: () => finish(reverb(key(523.25), { wet: 0.12, size: 0.6, tail: 0.3 }), 0.5),
    gift: () =>
      finish(
        reverb(
          arpeggio(
            880,
            [
              [0, 0],
              [5, 0.08],
              [9, 0.16],
            ],
            0.9,
            0.2,
          ),
          { wet: 0.25, tail: 0.5 },
        ),
        0.36,
      ),
    sun: () =>
      finish(
        reverb(
          arpeggio(
            659.25,
            [
              [0, 0],
              [4, 0.07],
              [7, 0.14],
              [12, 0.21],
            ],
            1.1,
            0.26,
          ),
          { wet: 0.28, tail: 0.6 },
        ),
        0.42,
      ),
    hint: () =>
      finish(
        reverb(
          tune(
            587.33,
            [
              [0, 0],
              [7, 0.11],
            ],
            0.8,
          ),
          { wet: 0.2, tail: 0.4 },
        ),
        0.42,
      ),
    tick: () =>
      finish(knock(840, { q: 12, decay: 0.03, click: 0.3, seed: 848, seconds: 0.16 }), 0.34),
    win: () =>
      finish(
        reverb(
          mix(
            tune(
              523.25,
              [
                [0, 0],
                [2, 0.09],
                [4, 0.18],
                [7, 0.27],
                [9, 0.36],
                [12, 0.45],
                [16, 0.63, 0.9],
                [19, 0.63, 0.7],
                [12, 0.63, 0.8],
              ],
              1.7,
            ),
            arpeggio(
              1046.5,
              [
                [0, 0.63],
                [7, 0.63],
              ],
              1.7,
              0.5,
            ),
            0,
            0.3,
          ),
          { wet: 0.25, tail: 0.8 },
        ),
        0.6,
      ),
    star: () =>
      finish(
        reverb(mix(key(783.99, 0.6), bell(1567.98, 0.7, 0.25), 0, 0.35), { wet: 0.25, tail: 0.5 }),
        0.46,
      ),
    lost: () =>
      finish(
        reverb(
          tune(
            392,
            [
              [0, 0],
              [-3, 0.17],
              [-5, 0.34],
              [-12, 0.56, 1.1],
            ],
            1.5,
          ),
          { wet: 0.25, tail: 0.7 },
        ),
        0.5,
      ),
  };
}

/** Dò San Hô: brittle dead coral, plucked notes that climb as the reef opens, and water around it all. */
function reef() {
  /** A drop of water: a short tone that bends up. */
  const drop = (from, to, seconds = 0.16, decay = 0.035) =>
    env(
      osc(seconds, (t) => from + (to - from) * Math.min(1, t / 0.06)),
      0.002,
      decay,
    );
  /** One soft plucked note with a bell in it. */
  const pluck = (freq, seconds = 0.7, decay = 0.16) => {
    const out = env(osc(seconds, freq, 'tri'), 0.002, decay);
    mix(out, env(osc(seconds, freq * 2), 0.002, decay * 0.7), 0, 0.45);
    mix(out, env(osc(seconds, freq * 4.02), 0.001, decay * 0.25), 0, 0.22);
    return out;
  };
  return {
    bloom: () => {
      const out = buffer(0.85);
      mix(out, pluck(293.66), 0, 1);
      mix(out, drop(520, 900), 0.005, 0.3);
      return finish(reverb(out, { wet: 0.22, size: 0.8, tail: 0.5 }), 0.42);
    },
    no: () => {
      const out = buffer(0.24);
      mix(out, drop(240, 200, 0.12, 0.03), 0, 1);
      mix(out, drop(200, 165, 0.12, 0.03), 0.085, 1);
      return finish(out, 0.4);
    },
    hint: () => {
      const out = buffer(1);
      mix(out, pluck(587.33, 0.8, 0.2), 0, 0.8);
      mix(out, pluck(880, 0.8, 0.24), 0.11, 0.8);
      return finish(reverb(out, { wet: 0.26, tail: 0.6 }), 0.42);
    },
    alive: () => {
      const out = buffer(2.6);
      const swell = env(
        biquad(noise(2.2, 940), 'bandpass', (t) => 380 + 900 * t, 0.8),
        0.7,
        0.4,
      );
      mix(out, swell, 0, 0.5);
      [0, 4, 7, 9, 12, 16, 19, 24].forEach((tone, i) => {
        mix(out, pluck(293.66 * 2 ** (tone / 12), 1.4, 0.36), i * 0.105, 0.75 - i * 0.04);
      });
      for (let i = 0; i < 9; i++)
        mix(out, drop(500 + ((i * 137) % 500), 1100 + ((i * 211) % 700)), 0.15 + i * 0.12, 0.16);
      return finish(reverb(out, { wet: 0.3, tail: 0.9 }), 0.6);
    },
    pearl: () => finish(reverb(pluck(1174.66, 0.9, 0.22), { wet: 0.28 }), 0.36),
    zone: () => {
      const out = buffer(2.8);
      for (const [tone, at, gain] of [
        [0, 0, 0.9],
        [7, 0.16, 0.8],
        [12, 0.32, 0.85],
        [16, 0.48, 0.8],
        [12, 0.72, 0.5],
        [19, 0.72, 0.9],
        [24, 0.88, 0.7],
      ])
        mix(out, pluck(293.66 * 2 ** (tone / 12), 1.8, 0.55), at, gain);
      return finish(reverb(out, { wet: 0.32, tail: 1 }), 0.62);
    },
  };
}

/** Trâu Về Chuồng: buffaloes on wet mud, heads on wood, moos, a duck, and wooden bells. */
function buffaloes() {
  /** Mud under a belly: low noise that gurgles. */
  const slosh = (seconds, seed) => {
    const out = env(
      biquad(noise(seconds, seed), 'bandpass', (t) => 520 + 380 * Math.sin(t * 34) + t * 500, 1.1),
      0.03,
      seconds * 0.3,
    );
    const r = random(seed + 4);
    for (let i = 0; i < 7; i++) {
      const f = 240 + Math.abs(r()) * 320;
      mix(
        out,
        env(
          osc(0.07, (t) => f + t * 3800),
          0.004,
          0.02,
        ),
        Math.abs(r()) * seconds * 0.7,
        0.22,
      );
    }
    return out;
  };
  const wood = (freq, seed) =>
    knock(freq, { q: 12, decay: 0.045, click: 0.25, seed, seconds: 0.3 });
  /** A wooden bell: two clappers, one after the other. */
  const lowing = (root, seed) => {
    const out = buffer(0.5);
    mix(out, wood(root, seed), 0, 1);
    mix(out, wood(root * 1.26, seed + 1), 0.085, 0.7);
    mix(out, env(osc(0.4, root * 2.02), 0.001, 0.07), 0, 0.25);
    return out;
  };
  return {
    hop: () => {
      const out = buffer(0.2);
      mix(
        out,
        env(
          osc(0.14, (t) => 210 + t * 1500),
          0.004,
          0.035,
        ),
        0,
        0.7,
      );
      mix(out, slosh(0.12, 905), 0.05, 0.6);
      return finish(out, 0.32);
    },
    back: () => {
      const out = buffer(0.24);
      mix(
        out,
        env(
          osc(0.2, (t) => 620 - t * 1900),
          0.006,
          0.05,
        ),
        0,
        0.6,
      );
      mix(out, slosh(0.18, 929), 0, 0.5);
      return finish(out, 0.3);
    },
    hint: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [7, 0.1],
            ],
            0.8,
            0.2,
          ),
          { wet: 0.2, tail: 0.5 },
        ),
        0.42,
      ),
    win: () => {
      const out = buffer(2);
      // A bamboo flute's phrase over wooden bells.
      for (const [semi, at, long] of [
        [0, 0, 0.16],
        [4, 0.15, 0.16],
        [7, 0.3, 0.16],
        [9, 0.45, 0.3],
        [7, 0.72, 0.16],
        [12, 0.87, 0.75],
      ]) {
        const f = 587.33 * 2 ** (semi / 12);
        const note = osc(
          long + 0.12,
          (t) => f * (1 + 0.007 * Math.sin(t * 34) * Math.min(1, t * 6)),
        );
        mix(note, osc(long + 0.12, f * 2), 0, 0.18);
        mix(note, biquad(noise(long + 0.12, 940 + semi), 'bandpass', f * 1.5, 2), 0, 0.12);
        mix(out, env(note, 0.025, 0.05, long * 0.8), at, 0.6);
      }
      for (const [n, at] of [0, 0.3, 0.45, 0.87, 1.02].entries())
        mix(out, lowing([392, 494, 587, 784, 587][n], 950 + n * 3), at, 0.5);
      return finish(reverb(out, { wet: 0.24, size: 0.9, tail: 0.7 }), 0.6);
    },
  };
}

/** Tìm Cún Con: crates scraped over tiles, a drum that rolls and clanks, and a music box for the puppy. */
function boxYard() {
  const yard = (out, wet = 0.1, tail = 0.35) => reverb(out, { wet, size: 0.7, tail });
  const thump = (seconds, from, to, decay, seed, bright) =>
    mix(
      env(
        osc(seconds, (t) => to + (from - to) * Math.exp(-t * 45)),
        0.001,
        decay,
      ),
      env(biquad(noise(seconds, seed), 'lowpass', bright), 0.001, decay * 0.6),
      0,
      0.7,
    );
  const foot = (freq, seed) => () => {
    const out = buffer(0.12);
    mix(out, env(biquad(noise(0.1, seed), 'bandpass', freq, 1.2), 0.002, 0.014), 0, 1);
    mix(out, thump(0.1, 170, 90, 0.018, seed + 1, 500), 0, 0.5);
    return finish(out, 0.24);
  };
  /** Wood dragged over tiles: it sticks and slips, with a knock as it starts. */
  const scrape = (seed, pitch) => () => {
    const out = buffer(0.36);
    const r = random(seed);
    const drag = biquad(noise(0.3, seed + 1), 'bandpass', (t) => (620 + t * 500) * pitch, 1.6);
    let grip = 1;
    for (let i = 0; i < drag.length; i++) {
      if (i % 420 === 0) grip = 0.45 + Math.abs(r()) * 0.75;
      const t = i / drag.length;
      drag[i] *= grip * Math.min(1, t * 9) * (1 - t) ** 0.8;
    }
    mix(out, drag, 0, 1.5);
    mix(out, knock(210 * pitch, { q: 6, decay: 0.035, seed: seed + 2, seconds: 0.2 }), 0, 0.7);
    mix(out, knock(330 * pitch, { q: 7, decay: 0.03, seed: seed + 3, seconds: 0.12 }), 0.21, 0.4);
    return finish(yard(out), 0.44);
  };
  /** The hollow ring of an oil drum. */
  const drum = (seconds, decay, seed) => {
    const out = buffer(seconds);
    for (const [freq, gain, k] of [
      [148, 1, 1],
      [263, 0.7, 0.8],
      [431, 0.5, 0.6],
      [702, 0.3, 0.45],
      [1190, 0.18, 0.3],
    ])
      mix(out, env(osc(seconds, freq), 0.001, decay * k), 0, gain);
    return mix(out, env(biquad(noise(0.06, seed), 'bandpass', 1900, 0.8), 0.001, 0.01), 0, 0.8);
  };
  const box = (root, notes, seconds, decay = 0.35) => arpeggio(root, notes, seconds, decay);
  return {
    step: foot(1500, 2101),
    'step-2': foot(1250, 2105),
    push: scrape(2111, 1),
    'push-2': scrape(2121, 1.12),
    roll: () => {
      const out = buffer(0.8);
      const rumble = biquad(noise(0.75, 2131), 'bandpass', 210, 1.1);
      for (let i = 0; i < rumble.length; i++) {
        const t = i / RATE;
        rumble[i] *=
          (0.6 + 0.4 * Math.sin(t * 74)) * Math.min(1, t * 30) * Math.max(0, 1 - t / 0.75) ** 1.2;
      }
      mix(out, rumble, 0, 2.4);
      mix(out, drum(0.5, 0.09, 2132), 0, 0.35);
      return finish(yard(out), 0.46);
    },
    clank: () => finish(yard(drum(0.7, 0.16, 2141), 0.14), 0.5),
    stuck: () => {
      const out = buffer(0.3);
      mix(out, thump(0.25, 150, 74, 0.04, 2151, 600), 0, 1);
      mix(out, knock(240, { q: 5, decay: 0.03, seed: 2152, seconds: 0.2 }), 0.01, 0.6);
      return finish(yard(out), 0.44);
    },
    plate: () => {
      const out = buffer(0.4);
      mix(out, thump(0.15, 260, 120, 0.02, 2161, 1500), 0, 0.8);
      mix(
        out,
        box(
          659.25,
          [
            [0, 0],
            [5, 0.07],
          ],
          0.36,
          0.12,
        ),
        0.03,
        0.6,
      );
      return finish(yard(out), 0.4);
    },
    gate: () => {
      const out = buffer(0.55);
      // Steel posts sliding in their sleeves, and home.
      const slide = biquad(noise(0.34, 2171), 'bandpass', (t) => 2300 - t * 3200, 3);
      for (let i = 0; i < slide.length; i++) slide[i] *= Math.sin((i / slide.length) * Math.PI);
      mix(out, slide, 0, 0.8);
      for (let i = 0; i < 3; i++)
        mix(
          out,
          knock(620 + i * 90, { q: 12, decay: 0.03, seed: 2172 + i }),
          0.27 + i * 0.022,
          0.6,
        );
      mix(out, thump(0.2, 130, 60, 0.05, 2176, 700), 0.3, 0.8);
      return finish(yard(out, 0.14), 0.42);
    },
    found: () =>
      finish(
        yard(
          box(
            1046.5,
            [
              [0, 0],
              [4, 0.07],
              [7, 0.14],
              [12, 0.21, 1.2],
            ],
            1,
            0.22,
          ),
          0.22,
          0.6,
        ),
        0.46,
      ),
    back: () => {
      const out = buffer(0.24);
      mix(
        out,
        env(
          osc(0.2, (t) => 640 - t * 1700),
          0.006,
          0.05,
        ),
        0,
        0.6,
      );
      mix(out, env(biquad(noise(0.18, 2181), 'bandpass', 900, 1.2), 0.02, 0.04), 0, 0.5);
      return finish(out, 0.28);
    },
    hint: () =>
      finish(
        yard(
          box(
            587.33,
            [
              [0, 0],
              [7, 0.1],
            ],
            0.8,
            0.2,
          ),
          0.2,
          0.5,
        ),
        0.4,
      ),
    bone: () => {
      const out = buffer(0.5);
      mix(out, knock(1250, { q: 14, decay: 0.03, seed: 2191 }), 0, 0.6);
      mix(out, box(783.99, [[0, 0]], 0.45, 0.14), 0.01, 0.8);
      return finish(yard(out, 0.18), 0.46);
    },
    win: () => {
      const out = buffer(2);
      const tune = [
        [0, 0],
        [7, 0.12],
        [4, 0.24],
        [7, 0.36],
        [12, 0.48, 1.1],
        [9, 0.66],
        [16, 0.84, 1.2],
      ];
      mix(out, box(523.25, tune, 2, 0.5));
      mix(
        out,
        box(
          261.63,
          [
            [0, 0],
            [5, 0.48],
            [0, 0.84],
          ],
          2,
          0.6,
        ),
        0,
        0.45,
      );
      return finish(yard(out, 0.24, 0.8), 0.6);
    },
  };
}

/** Múa Rối Bóng: bamboo and small wooden things by the lamp, a zither when they fit, and a troupe's drums. */
function puppetNight() {
  /** A plucked zither string: a burst of noise that runs round in a loop as long as the note. */
  const string = (freq, seconds = 1.6, seed = 900, bright = 0.5) => {
    const out = buffer(seconds);
    const loop = Math.round(RATE / freq);
    const line = biquad(noise(loop / RATE, seed + Math.round(freq)), 'lowpass', 5200);
    for (let i = 0; i < out.length; i++) {
      const k = i % loop;
      out[i] = line[k];
      line[k] = (line[k] * bright + line[(k + 1) % loop] * (1 - bright)) * 0.9965;
    }
    return env(out, 0.001, seconds * 0.35);
  };
  /** Notes of the scale Hò, Xự, Xang, Xê, Cống, counted from D. */
  const SCALE = [0, 2, 5, 7, 9];
  const note = (n) => 293.66 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
  const run = (notes, gap, seconds, seed = 900) => {
    const out = buffer(seconds);
    for (const [i, n] of notes.entries()) {
      mix(out, string(note(n), seconds - i * gap, seed + i), i * gap, 0.9 - (i % 2) * 0.15);
    }
    return out;
  };
  const drum = (freq, seconds = 0.5) =>
    mix(
      env(
        osc(seconds, (t) => freq * (1 + 0.6 * Math.exp(-t * 40))),
        0.002,
        0.13,
      ),
      env(biquad(noise(seconds, 931), 'bandpass', freq * 5, 1.2), 0.001, 0.02),
      0,
      0.9,
    );
  const rim = (seed) => knock(1250, { q: 12, decay: 0.018, seed, seconds: 0.12 });
  return {
    take: () =>
      finish(
        mix(
          mix(buffer(0.16), knock(620, { decay: 0.025, seed: 901, seconds: 0.14 }), 0, 0.8),
          env(biquad(noise(0.12, 902), 'bandpass', 2600, 1.2), 0.02, 0.025),
          0,
          0.35,
        ),
        0.3,
      ),
    put: () => finish(knock(410, { q: 7, decay: 0.035, seed: 904, seconds: 0.2 }), 0.34),
    notch: () =>
      finish(knock(1750, { q: 8, decay: 0.008, click: 0.7, seed: 906, seconds: 0.05 }), 0.2),
    tap: () => finish(knock(900, { decay: 0.02, seed: 908, seconds: 0.12 }), 0.28),
    fit: () => {
      const out = buffer(1.1);
      mix(out, knock(520, { decay: 0.03, seed: 910 }), 0, 0.55);
      mix(out, string(note(5), 1, 911), 0.02, 1);
      mix(out, string(note(8), 0.9, 912), 0.1, 0.85);
      return finish(reverb(out, { wet: 0.2, tail: 0.5 }), 0.5);
    },
    hint: () => finish(reverb(run([3, 5, 4], 0.1, 1.2, 915), { wet: 0.25, tail: 0.6 }), 0.42),
    alive: () => {
      const out = buffer(2.6);
      mix(out, run([0, 1, 2, 3, 4, 5, 6, 7, 8, 10], 0.055, 2.5, 920), 0, 0.8);
      mix(out, bell(note(10), 1.8, 0.7), 0.56, 0.35);
      mix(
        out,
        env(
          biquad(noise(0.9, 921), 'bandpass', (t) => 500 + t * 3400, 1.1),
          0.35,
          0.18,
        ),
        0,
        0.3,
      );
      return finish(reverb(out, { wet: 0.28, tail: 0.9 }), 0.6);
    },
    lantern: () => {
      const out = buffer(0.9);
      mix(
        out,
        env(
          biquad(noise(0.3, 925), 'bandpass', (t) => 600 + t * 2600, 1),
          0.05,
          0.06,
        ),
        0,
        0.5,
      );
      mix(out, bell(note(9), 0.85, 0.28), 0.07, 0.7);
      return finish(reverb(out, { wet: 0.22, tail: 0.4 }), 0.4);
    },
    zither: () => {
      const tune = [
        [5, 0],
        [7, 0.22],
        [8, 0.44],
        [7, 0.66],
        [5, 0.88],
        [4, 1.1],
        [5, 1.32],
      ];
      const out = buffer(2.9);
      for (const [n, at] of tune) mix(out, string(note(n), 1.5, 940 + n), at, 0.8);
      return finish(reverb(out, { wet: 0.25, tail: 0.7 }), 0.48, 0.3);
    },
    drums: () => {
      const out = buffer(2);
      for (const [at, low] of [
        [0, 1],
        [0.2, 0],
        [0.3, 0],
        [0.42, 1],
        [0.62, 0],
        [0.72, 0],
        [0.84, 1],
        [1.04, 1],
        [1.24, 1],
      ]) {
        mix(out, low ? drum(118) : rim(933), at, low ? 1 : 0.5);
      }
      return finish(reverb(drive(out, 1.6), { wet: 0.16, size: 0.7, tail: 0.4 }), 0.6);
    },
    hooves: () => {
      const out = buffer(1.8);
      for (let k = 0; k < 4; k++) {
        for (const [d, f] of [
          [0, 640],
          [0.09, 760],
          [0.18, 560],
        ]) {
          mix(out, knock(f, { q: 6, decay: 0.03, seed: 950 + k, seconds: 0.2 }), k * 0.4 + d, 0.9);
        }
      }
      return finish(reverb(out, { wet: 0.14, size: 0.6, tail: 0.3 }), 0.5);
    },
    bell: () => {
      const out = buffer(1.3);
      for (const at of [0, 0.09, 0.18, 0.5, 0.59, 0.68]) mix(out, bell(2093, 0.6, 0.16), at, 0.7);
      return finish(reverb(out, { wet: 0.15, tail: 0.3 }), 0.38);
    },
    frog: () => {
      const croak = (seconds, freq) => {
        const out = osc(seconds, freq, 'saw');
        for (let i = 0; i < out.length; i++) {
          const t = i / RATE;
          out[i] *=
            (0.5 + 0.5 * Math.sin(2 * Math.PI * 34 * t)) ** 3 * Math.sin((Math.PI * t) / seconds);
        }
        return biquad(out, 'bandpass', 720, 1.6);
      };
      const out = buffer(1.1);
      mix(out, croak(0.32, 128), 0, 1);
      mix(out, croak(0.42, 116), 0.46, 1.1);
      return finish(reverb(out, { wet: 0.12, tail: 0.3 }), 0.55);
    },
    bird: () => {
      const out = buffer(1.2);
      for (const [at, f] of [
        [0, 2600],
        [0.14, 3000],
        [0.42, 2500],
        [0.55, 3100],
        [0.68, 2800],
      ]) {
        mix(
          out,
          env(
            osc(0.12, (t) => f + 900 * Math.sin(t * 40)),
            0.012,
            0.035,
          ),
          at,
          0.8,
        );
      }
      return finish(reverb(out, { wet: 0.28, tail: 0.6 }), 0.3);
    },
    squeak: () => {
      const out = buffer(0.7);
      for (const at of [0, 0.17, 0.34]) {
        mix(
          out,
          env(
            osc(0.1, (t) => 2300 + 1500 * Math.sin(t * 31), 'tri'),
            0.01,
            0.03,
          ),
          at,
          0.8,
        );
      }
      return finish(out, 0.28);
    },
    owl: () => {
      const hoot = (seconds, freq) => {
        const tone = osc(seconds, (t) => freq * (1 - 0.06 * t) + 5 * Math.sin(t * 34));
        const breath = biquad(noise(seconds, 960), 'bandpass', freq * 1.1, 5);
        const out = mix(tone, breath, 0, 0.35);
        for (let i = 0; i < out.length; i++) out[i] *= Math.sin((Math.PI * i) / out.length) ** 0.8;
        return out;
      };
      const out = buffer(1.6);
      mix(out, hoot(0.3, 392), 0, 0.8);
      mix(out, hoot(0.75, 370), 0.48, 1);
      return finish(reverb(out, { wet: 0.3, tail: 0.8 }), 0.45);
    },
  };
}

/** Cá Ngựa: hooves on lacquered wood, a die on a bronze drum, a kick, and horses coming home. */
function horses() {
  /** One hoof: a hollow wooden clop. */
  const clop = (freq, seed, seconds = 0.16) =>
    mix(
      knock(freq, { q: 7, decay: 0.026, click: 0.25, seed, seconds }),
      env(
        osc(seconds, (t) => freq * 0.42 * (1 + Math.exp(-t * 60))),
        0.001,
        0.03,
      ),
      0,
      0.7,
    );
  /** The drum's skin of bronze answers a knock. */
  const bronze = (freq, seconds, decay) => {
    const out = buffer(seconds);
    for (const [ratio, gain] of [
      [1, 1],
      [1.52, 0.7],
      [2.31, 0.5],
      [3.17, 0.34],
      [4.42, 0.2],
    ])
      mix(out, env(osc(seconds, freq * ratio), 0.001, decay / ratio ** 0.7), 0, gain);
    return out;
  };
  /** A neigh: a buzzing voice that leaps up and shakes its way down. */
  const neigh = (seconds, seed, high = 1) => {
    const pitch = (t) => {
      const k = t / seconds;
      const arch = k < 0.18 ? 520 + (k / 0.18) * 620 : 1140 - ((k - 0.18) / 0.82) ** 0.8 * 660;
      return high * arch * (1 + 0.075 * Math.sin(2 * Math.PI * 13.5 * t) * Math.min(1, k * 5));
    };
    const voice = osc(seconds, pitch, 'saw');
    const breath = noise(seconds, seed);
    const out = buffer(seconds);
    mix(out, biquad(voice, 'bandpass', 1500, 2.2), 0, 1);
    mix(out, biquad(voice, 'bandpass', 2700, 3), 0, 0.6);
    mix(
      out,
      biquad(breath, 'bandpass', (t) => pitch(t) * 2, 2),
      0,
      0.35,
    );
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] *= 0.72 + 0.28 * Math.sin(2 * Math.PI * 13.5 * t + 1);
    }
    return env(out, 0.05, seconds * 0.24, seconds * 0.45);
  };
  return {
    hoof: () => {
      const out = buffer(0.24);
      mix(out, clop(620, 401), 0, 0.8);
      mix(out, clop(520, 403), 0.052, 1);
      return finish(reverb(out, { wet: 0.1, size: 0.5, tail: 0.2 }), 0.42);
    },
    leap: () => {
      const out = buffer(0.5);
      mix(out, clop(480, 405), 0, 0.7);
      mix(
        out,
        env(
          biquad(noise(0.45, 406), 'bandpass', (t) => 500 + t * 3600, 1.3),
          0.09,
          0.1,
        ),
        0.03,
        0.7,
      );
      return finish(out, 0.4);
    },
    drop: () => finish(reverb(clop(430, 407), { wet: 0.12, size: 0.5, tail: 0.2 }), 0.42),
    die: () => {
      const out = buffer(0.7);
      mix(out, knock(1750, { q: 8, decay: 0.016, click: 0.6, seed: 409, seconds: 0.1 }), 0, 1);
      mix(out, bronze(392, 0.7, 0.13), 0, 0.42);
      return finish(reverb(out, { wet: 0.12, size: 0.7, tail: 0.3 }), 0.5);
    },
    kick: () => {
      const out = buffer(1.1);
      mix(out, boom(0.5, { from: 190, to: 60, body: 0.1, bright: 2600, seed: 411 }), 0, 1);
      mix(out, clop(700, 412), 0, 0.8);
      mix(out, neigh(0.75, 413, 1.12), 0.09, 0.8);
      return finish(reverb(out, { wet: 0.16, size: 0.9, tail: 0.5 }), 0.75);
    },
    home: () => {
      const out = buffer(0.6);
      mix(out, clop(360, 415, 0.25), 0, 1);
      mix(out, boom(0.3, { from: 120, to: 50, body: 0.07, seed: 416 }), 0, 0.4);
      mix(out, clop(440, 417), 0.2, 0.45);
      return finish(reverb(out, { wet: 0.14, size: 0.6, tail: 0.3 }), 0.5);
    },
    finish: () => {
      const out = buffer(1.9);
      mix(out, neigh(0.8, 419), 0, 0.55);
      mix(
        out,
        arpeggio(
          523.25,
          [
            [0, 0],
            [4, 0.09],
            [7, 0.18],
            [12, 0.27, 1.2],
            [16, 0.4, 0.5],
          ],
          1.9,
          0.5,
        ),
        0.05,
        0.55,
      );
      return finish(reverb(out, { wet: 0.25 }), 0.65);
    },
    rocket: () => {
      const out = buffer(1.1);
      mix(out, boom(0.7, { from: 130, to: 48, body: 0.16, bright: 1500, seed: 421 }), 0, 1);
      const r = random(422);
      for (let i = 0; i < 26; i++)
        mix(
          out,
          env(biquad(noise(0.03, 430 + i), 'highpass', 3200), 0.0005, 0.006),
          0.14 + Math.abs(r()) * 0.6,
          0.35 * Math.abs(r()),
        );
      return finish(reverb(out, { wet: 0.3, size: 1.2, tail: 0.6 }), 0.5);
    },
  };
}

/** A pond at night: a line whipping out, a float landing, a fish on, the reel and the catch. */
function pond() {
  const plop = (seed, pitch = 1) => {
    const out = buffer(0.5);
    mix(
      out,
      env(
        osc(0.25, (t) => 380 * pitch + t * 1800 * pitch),
        0.002,
        0.06,
      ),
      0,
      0.5,
    );
    mix(out, env(biquad(noise(0.4, seed), 'bandpass', 900 * pitch, 1.2), 0.003, 0.09), 0.01, 0.8);
    return out;
  };
  const ratchet = (count, gap, seed) => {
    const out = buffer(count * gap + 0.1);
    for (let i = 0; i < count; i++)
      mix(
        out,
        knock(2600 + (i % 2) * 300, { decay: 0.012, seed: seed + i, seconds: 0.06 }),
        i * gap,
        0.6,
      );
    return out;
  };
  return {
    cast: () =>
      finish(
        env(
          biquad(noise(0.45, 91), 'bandpass', (t) => 900 + t * 5200, 1.4),
          0.04,
          0.16,
        ),
        0.5,
      ),
    plop: () => finish(reverb(plop(92), { wet: 0.18, size: 0.6 }), 0.6),
    nibble: () => {
      const out = buffer(0.3);
      mix(out, plop(98, 1.5), 0, 0.7);
      mix(out, knock(1500, { q: 16, decay: 0.02, click: 0.1, seed: 99, seconds: 0.08 }), 0, 0.4);
      return finish(out, 0.28);
    },
    bite: () => {
      const out = buffer(0.9);
      mix(out, splash(0.7, 93), 0, 0.9);
      mix(out, bell(1046.5, 0.5, 0.25), 0.02, 0.35);
      return finish(reverb(out, { wet: 0.15, size: 0.6 }), 0.8);
    },
    strike: () =>
      finish(
        env(
          biquad(noise(0.25, 94), 'highpass', (t) => 1500 + t * 9000, 0.9),
          0.005,
          0.07,
        ),
        0.6,
      ),
    splash: () => {
      const out = buffer(1);
      mix(out, splash(0.9, 100), 0, 1);
      mix(out, env(biquad(noise(0.4, 101), 'lowpass', 420, 0.9), 0.004, 0.09), 0, 0.9);
      return finish(reverb(out, { wet: 0.16, size: 0.8, tail: 0.4 }), 0.75);
    },
    reel: () => finish(ratchet(8, 0.05, 95), 0.45),
    catch: () => {
      const out = buffer(1.6);
      mix(out, splash(0.5, 96), 0, 0.5);
      mix(
        out,
        arpeggio(
          659.25,
          [
            [0, 0],
            [5, 0.1],
            [9, 0.2],
          ],
          1.4,
          0.5,
        ),
        0.12,
        0.8,
      );
      return finish(reverb(out, { wet: 0.25 }), 0.65);
    },
    gold: () =>
      finish(
        reverb(
          arpeggio(
            587.33,
            [
              [0, 0],
              [4, 0.08],
              [7, 0.16],
              [12, 0.24],
              [16, 0.34, 1.1],
            ],
            2.0,
            0.7,
          ),
          {
            wet: 0.32,
          },
        ),
        0.7,
      ),
    miss: () => finish(reverb(plop(97, 0.6), { wet: 0.2 }), 0.45),
    // A festival drum: its rim for the count, its skin to begin.
    count: () => {
      const out = buffer(0.4);
      mix(out, knock(560, { q: 10, decay: 0.06, click: 0.5, seed: 102 }), 0, 1);
      mix(out, boom(0.35, { from: 170, to: 95, body: 0.07, seed: 103, bright: 300 }), 0, 0.5);
      return finish(out, 0.55);
    },
    go: () => {
      const out = buffer(1.1);
      for (const [at, gain] of [
        [0, 0.7],
        [0.11, 1],
      ])
        mix(out, boom(0.6, { from: 190, to: 82, body: 0.15, seed: 104, bright: 500 }), at, gain);
      mix(out, bell(880, 0.9, 0.35), 0.11, 0.3);
      return finish(reverb(out, { wet: 0.2, tail: 0.5 }), 0.75);
    },
    tick: () =>
      finish(knock(980, { q: 13, decay: 0.035, click: 0.35, seed: 105, seconds: 0.15 }), 0.42),
    win: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [4, 0.12],
              [7, 0.24],
              [12, 0.4, 1.2],
            ],
            2.0,
            0.7,
          ),
          { wet: 0.3 },
        ),
        0.65,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [0, 0],
              [-2, 0.18],
              [-5, 0.36],
            ],
            1.8,
            0.6,
          ),
          { wet: 0.3 },
        ),
        0.5,
      ),
  };
}

/** A wooden piece set on a board: a soft felt thud and a short knock; `weight` makes it deeper. */
function woodPiece(seed, pitch = 1, weight = 1) {
  const thud = env(biquad(noise(0.3, seed), 'lowpass', 500 * pitch), 0.001, 0.025 * weight);
  const knockBody = knock(520 * pitch, {
    q: 4,
    decay: 0.035 * weight,
    click: 0.12,
    seed: seed + 3,
    seconds: 0.3,
  });
  const low = env(osc(0.3, 150 * pitch), 0.001, 0.03 * weight);
  return mix(mix(mix(buffer(0.3), thud, 0, 1.4), knockBody, 0, 0.9), low, 0, 0.5 * weight);
}

/** Pieces for a chess-like game: every move, capture and result. */
function boardGame(pitch, weight) {
  return {
    move: () => finish(reverb(woodPiece(51, pitch, weight), { wet: 0.1, size: 0.6 }), 0.75),
    other: () => finish(reverb(woodPiece(52, pitch * 0.93, weight), { wet: 0.1, size: 0.6 }), 0.65),
    capture: () => {
      const out = buffer(0.5);
      mix(out, woodPiece(53, pitch * 1.08, weight), 0, 0.8);
      mix(out, woodPiece(54, pitch * 0.9, weight * 1.2), 0.05, 1);
      return finish(reverb(out, { wet: 0.14, size: 0.6 }), 0.85);
    },
    castle: () => {
      const out = buffer(0.5);
      mix(out, woodPiece(55, pitch, weight), 0, 1);
      mix(out, woodPiece(56, pitch * 0.95, weight), 0.11, 0.85);
      return finish(reverb(out, { wet: 0.12, size: 0.6 }), 0.75);
    },
    check: () =>
      finish(
        reverb(
          arpeggio(
            880,
            [
              [0, 0],
              [-2, 0.07],
            ],
            0.8,
            0.18,
          ),
          { wet: 0.25 },
        ),
        0.4,
      ),
    promote: () =>
      finish(
        reverb(
          mix(
            woodPiece(57, pitch, weight),
            arpeggio(
              659.25,
              [
                [0, 0.04],
                [7, 0.12],
                [12, 0.2],
              ],
              1.1,
              0.35,
            ),
            0,
            0.5,
          ),
          { wet: 0.25 },
        ),
        0.7,
      ),
    pick: () =>
      finish(
        knock(1300 * pitch, { q: 5, decay: 0.012, click: 0.15, seed: 58, seconds: 0.08 }),
        0.25,
      ),
    offer: () =>
      finish(
        reverb(
          arpeggio(
            587.33,
            [
              [0, 0],
              [5, 0.14],
            ],
            1.0,
            0.35,
          ),
          { wet: 0.3 },
        ),
        0.45,
      ),
    refused: () => finish(env(biquad(osc(0.2, 140, 'square'), 'lowpass', 600), 0.005, 0.06), 0.35),
    win: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [4, 0.12],
              [7, 0.24],
              [12, 0.4, 1.2],
            ],
            2.0,
            0.7,
          ),
          { wet: 0.3 },
        ),
        0.65,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [3, 0],
              [0, 0.22],
              [-4, 0.46, 1.1],
            ],
            2.0,
            0.7,
          ),
          { wet: 0.35 },
        ),
        0.55,
      ),
    draw: () =>
      finish(
        reverb(
          arpeggio(
            440,
            [
              [0, 0],
              [5, 0.18],
              [0, 0.36, 0.8],
            ],
            1.6,
            0.5,
          ),
          { wet: 0.3 },
        ),
        0.5,
      ),
  };
}

/** Weighted wooden pieces on felt: carried, set down, struck off the board, and a king falling. */
function staunton() {
  const room = { wet: 0.12, size: 0.6 };
  return {
    slide: () => {
      const seconds = 0.34;
      const felt = biquad(noise(seconds, 71), 'bandpass', (t) => 1500 - t * 1900, 0.8);
      const out = env(felt, 0.06, 0.09, 0.08);
      return finish(biquad(out, 'lowpass', 2600), 0.16);
    },
    land: () => finish(reverb(woodPiece(72, 0.94, 1.25), room), 0.75),
    jump: () => {
      const out = buffer(0.36);
      mix(out, woodPiece(73, 1.5, 0.6), 0, 0.5);
      mix(
        out,
        env(
          biquad(noise(0.3, 74), 'bandpass', (t) => 700 + t * 2600, 1),
          0.09,
          0.06,
        ),
        0.02,
        0.5,
      );
      return finish(out, 0.3);
    },
    capture: () => {
      const out = buffer(0.55);
      mix(out, woodPiece(75, 1.35, 0.9), 0, 1);
      mix(out, knock(980, { q: 7, decay: 0.03, click: 0.3, seed: 76 }), 0.004, 0.5);
      mix(out, woodPiece(77, 0.8, 1.6), 0.028, 1);
      return finish(reverb(out, { wet: 0.16, size: 0.7 }), 0.9);
    },
    castle: () => finish(reverb(woodPiece(78, 0.82, 1.5), room), 0.8),
    tray: () => {
      const out = buffer(0.5);
      mix(out, woodPiece(79, 1.45, 0.8), 0, 1);
      mix(out, woodPiece(80, 1.6, 0.6), 0.075, 0.45);
      mix(out, woodPiece(81, 1.7, 0.5), 0.12, 0.2);
      return finish(reverb(out, room), 0.45);
    },
    setup: () => {
      const out = buffer(1.3);
      const r = random(82);
      for (let i = 0; i < 18; i++) {
        const at = 0.2 + (i / 18) * 0.55 + r() * 0.02;
        mix(out, woodPiece(83 + i * 4, 1.05 + r() * 0.2, 0.9), at, 0.5 + r() * 0.2);
      }
      return finish(reverb(out, room), 0.6);
    },
    topple: () => {
      const out = buffer(1.2);
      // It rocks on its foot, goes over, and rolls to rest.
      for (const [at, gain] of [
        [0, 0.12],
        [0.09, 0.16],
      ])
        mix(out, woodPiece(171, 1.2, 0.7), at, gain);
      mix(out, woodPiece(172, 0.66, 2), 0.41, 1);
      mix(
        out,
        env(
          osc(0.4, (t) => 95 - t * 60),
          0.002,
          0.08,
        ),
        0.41,
        0.7,
      );
      for (const [at, gain] of [
        [0.56, 0.4],
        [0.65, 0.2],
        [0.71, 0.1],
      ])
        mix(out, woodPiece(173 + Math.round(at * 100), 0.9, 1), at, gain);
      return finish(reverb(out, { wet: 0.2, size: 0.8 }), 0.9);
    },
  };
}

/** A card game's table: cards flicked and turned over, chips stacked and paid. */
function cardTable() {
  const flick = (seed, freq, seconds = 0.14) =>
    env(biquad(noise(seconds, seed), 'bandpass', freq, 0.9), 0.002, 0.025);
  const chip = (seed, pitch = 1) => knock(3200 * pitch, { q: 14, decay: 0.04, seed });
  return {
    deal: () => finish(reverb(flick(61, 2600), { wet: 0.08, size: 0.5 }), 0.6),
    flip: () => {
      const out = buffer(0.25);
      mix(out, flick(62, 1800, 0.1), 0, 0.8);
      mix(out, flick(63, 3400, 0.08), 0.045, 0.6);
      return finish(reverb(out, { wet: 0.08, size: 0.5 }), 0.6);
    },
    chip: () => {
      const out = buffer(0.35);
      mix(out, chip(64), 0, 1);
      mix(out, chip(65, 1.12), 0.05, 0.7);
      mix(out, chip(66, 0.94), 0.09, 0.5);
      return finish(reverb(out, { wet: 0.1, size: 0.5 }), 0.65);
    },
    pay: () => {
      const out = buffer(0.6);
      for (let i = 0; i < 6; i++)
        mix(out, chip(70 + i, 0.9 + (i % 3) * 0.1), i * 0.055, 1 - i * 0.1);
      return finish(reverb(out, { wet: 0.12, size: 0.6 }), 0.65);
    },
    tick: () => finish(knock(1800, { decay: 0.02, seed: 80 }), 0.3),
    tay: () =>
      finish(
        reverb(
          arpeggio(
            587.33,
            [
              [0, 0],
              [4, 0.09],
              [7, 0.18],
              [12, 0.27, 1.2],
            ],
            1.6,
            0.6,
          ),
          { wet: 0.3 },
        ),
        0.6,
      ),
    win: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [4, 0.12],
              [7, 0.24],
              [12, 0.4, 1.2],
            ],
            2.0,
            0.7,
          ),
          { wet: 0.3 },
        ),
        0.65,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [3, 0],
              [0, 0.22],
              [-4, 0.46, 1.1],
            ],
            2.0,
            0.7,
          ),
          { wet: 0.35 },
        ),
        0.55,
      ),
  };
}

/** Thương Hội Ngọc's counter: gems that clink, a coin, jewels in their boxes, and a guest at the door. */
function jeweller() {
  const { deal, flip, tick, win, lose } = cardTable();
  /** A hard little stone on lacquer: two glassy partials over a dry tap. */
  const clink = (freq, seed, seconds = 0.4) => {
    const out = buffer(seconds);
    mix(out, env(osc(seconds, freq), 0.0008, 0.05), 0, 0.6);
    mix(out, env(osc(seconds, freq * 2.71), 0.0006, 0.022), 0, 0.35);
    mix(out, knock(freq * 0.45, { q: 6, decay: 0.012, click: 0.4, seed, seconds: 0.1 }), 0, 0.8);
    return out;
  };
  const coin = (freq, seconds = 0.7) => {
    const out = buffer(seconds);
    for (const [k, partial] of [1, 1.51, 2.63].entries())
      mix(out, env(osc(seconds, freq * partial), 0.001, 0.16 / (k + 1)), 0, 0.5 / (k + 1));
    return out;
  };
  const room = (out, wet = 0.12) => reverb(out, { wet, size: 0.6, tail: 0.5 });
  const bells = (notes, seconds, decay, peak) =>
    finish(reverb(arpeggio(659.25, notes, seconds, decay), { wet: 0.3 }), peak);
  return {
    deal,
    tick,
    win,
    lose,
    card: flip,
    gem: () => finish(room(clink(2350, 911)), 0.5),
    gold: () => {
      const out = buffer(0.8);
      mix(out, coin(1870), 0, 1);
      mix(out, coin(2210), 0.07, 0.6);
      return finish(room(out), 0.5);
    },
    back: () => finish(room(clink(1500, 912)), 0.45),
    select: () =>
      finish(knock(1150, { q: 5, decay: 0.014, click: 0.2, seed: 913, seconds: 0.09 }), 0.3),
    // The box shuts: a soft thud and its clasp.
    hold: () => {
      const out = buffer(0.4);
      mix(out, knock(210, { q: 3, decay: 0.05, seed: 914, seconds: 0.3 }), 0, 1);
      mix(out, knock(2600, { q: 14, decay: 0.02, seed: 915, seconds: 0.12 }), 0.07, 0.5);
      return finish(room(out), 0.55);
    },
    buy: () => {
      const out = buffer(1);
      for (const [i, freq] of [1760, 2217, 2637].entries())
        mix(out, clink(freq, 916 + i, 0.5), i * 0.055, 0.7);
      mix(out, coin(1870), 0.16, 0.8);
      return finish(room(out, 0.18), 0.6);
    },
    turn: () =>
      bells(
        [
          [0, 0],
          [7, 0.11],
        ],
        1,
        0.28,
        0.42,
      ),
    guest: () =>
      bells(
        [
          [0, 0],
          [4, 0.09],
          [7, 0.18],
          [12, 0.27],
          [16, 0.4, 1.1],
        ],
        1.8,
        0.55,
        0.6,
      ),
    refused: () => finish(knock(300, { q: 4, decay: 0.04, seed: 921, seconds: 0.2 }), 0.4),
  };
}

/** Tiệm Thuốc Bắc: wooden drawers, a clay pot that bubbles, a fan on the coals, and a zither for a find. */
function apothecary() {
  const room = (out, wet = 0.14) => reverb(out, { wet, size: 0.7, tail: 0.6 });
  const wood = (freq, seed, q = 5) =>
    knock(freq, { q, decay: 0.035, click: 0.35, seed, seconds: 0.22 });
  const plop = (freq, seconds = 0.22) =>
    env(
      osc(seconds, (t) => freq * (0.7 + 1.1 * Math.min(1, t / 0.07))),
      0.002,
      0.045,
    );
  const hiss = (seconds, low, high, seed) =>
    biquad(biquad(noise(seconds, seed), 'highpass', low), 'lowpass', high);
  /** A plucked string, brighter at the start. */
  const pluck = (freq, seconds = 1.2) => {
    const out = buffer(seconds);
    for (const [k, gain] of [1, 0.55, 0.34, 0.2, 0.1].entries())
      mix(
        out,
        env(osc(seconds, freq * (k + 1) * (1 + k * k * 0.0004)), 0.002, 0.5 / (k + 1)),
        0,
        gain,
      );
    mix(out, knock(freq * 2, { q: 3, decay: 0.008, seed: 77, seconds: 0.06 }), 0, 0.3);
    return out;
  };
  const zither = (notes, seconds, root = 293.66) => {
    const out = buffer(seconds);
    for (const [semi, at, gain = 0.9] of notes)
      mix(out, pluck(root * 2 ** (semi / 12), Math.min(1.6, seconds - at)), at, gain);
    return reverb(out, { wet: 0.28 });
  };
  return {
    pick: () => {
      const out = buffer(0.35);
      mix(out, wood(620, 1101), 0, 0.8);
      mix(out, env(hiss(0.12, 1800, 6000, 1102), 0.01, 0.03), 0.02, 0.25);
      return finish(room(out), 0.45);
    },
    back: () => finish(room(wood(430, 1103)), 0.42),
    close: () =>
      finish(room(mix(mix(buffer(0.4), wood(300, 1104), 0), wood(240, 1105), 0.09, 0.8)), 0.45),
    drop: () => {
      const out = buffer(0.4);
      mix(out, plop(420), 0, 1);
      mix(out, plop(760, 0.14), 0.06, 0.4);
      mix(out, env(hiss(0.2, 900, 4200, 1106), 0.004, 0.04), 0, 0.3);
      return finish(room(out), 0.5);
    },
    pour: () => {
      const out = buffer(0.75);
      mix(out, env(hiss(0.7, 600, 2600, 1107), 0.06, 0.16, 0.25), 0, 0.5);
      for (let i = 0; i < 11; i++)
        mix(out, plop(380 + ((i * 137) % 420), 0.12), 0.05 + i * 0.045, 0.4);
      return finish(room(out), 0.42);
    },
    fire: () => {
      const out = buffer(0.8);
      for (let i = 0; i < 3; i++)
        mix(
          out,
          env(biquad(noise(0.22, 1110 + i), 'bandpass', 420 + i * 60, 0.9), 0.07, 0.05),
          i * 0.2,
          1,
        );
      for (let i = 0; i < 6; i++)
        mix(
          out,
          knock(2400 + i * 330, { q: 4, decay: 0.004, seed: 1120 + i, seconds: 0.04 }),
          0.12 + i * 0.09,
          0.22,
        );
      return finish(out, 0.45);
    },
    boil: () => {
      const out = buffer(1.6);
      mix(out, env(biquad(noise(1.6, 1130), 'lowpass', 420), 0.25, 0.3, 0.8), 0, 0.35);
      for (let i = 0; i < 22; i++)
        mix(out, plop(190 + ((i * 97) % 260), 0.16), 0.05 + i * 0.063, 0.3 + ((i * 7) % 5) * 0.08);
      return finish(out, 0.4, 0.2);
    },
    mark: () => finish(room(knock(1050, { q: 14, decay: 0.05, seed: 1131, seconds: 0.25 })), 0.4),
    lift: () => {
      const out = buffer(0.6);
      mix(out, knock(180, { q: 3, decay: 0.07, seed: 1132, seconds: 0.35 }), 0, 1);
      mix(out, knock(900, { q: 9, decay: 0.03, seed: 1133, seconds: 0.2 }), 0.03, 0.4);
      mix(out, env(hiss(0.45, 1400, 7000, 1134), 0.03, 0.12), 0.02, 0.3);
      return finish(room(out), 0.55);
    },
    fail: () => {
      const out = buffer(0.8);
      mix(out, env(hiss(0.7, 700, 3000, 1135), 0.01, 0.17), 0, 0.5);
      mix(
        out,
        env(
          osc(0.5, (t) => 210 - 150 * t, 'tri'),
          0.01,
          0.14,
        ),
        0.02,
        0.7,
      );
      return finish(room(out), 0.45);
    },
    known: () =>
      finish(
        zither(
          [
            [0, 0],
            [7, 0.09],
          ],
          1.2,
        ),
        0.42,
      ),
    found: () =>
      finish(
        zither(
          [
            [0, 0],
            [2, 0.07],
            [4, 0.14],
            [7, 0.21],
            [9, 0.28],
            [12, 0.38, 1.2],
            [19, 0.52, 0.7],
          ],
          2.2,
        ),
        0.62,
      ),
    wares: () =>
      finish(
        reverb(
          arpeggio(
            1318.5,
            [
              [0, 0],
              [5, 0.13],
            ],
            1,
            0.35,
          ),
          { wet: 0.2 },
        ),
        0.35,
      ),
    page: () => {
      const out = buffer(0.32);
      mix(out, env(hiss(0.28, 1500, 7500, 1136), 0.05, 0.06), 0, 0.8);
      mix(out, env(hiss(0.1, 2500, 9000, 1137), 0.005, 0.02), 0.17, 0.5);
      return finish(out, 0.35);
    },
    hint: () =>
      finish(
        zither(
          [
            [12, 0],
            [9, 0.12],
            [14, 0.24],
          ],
          1.4,
        ),
        0.42,
      ),
    win: () =>
      finish(
        zither(
          [
            [0, 0],
            [4, 0.14],
            [7, 0.28],
            [9, 0.42],
            [12, 0.56],
            [9, 0.74],
            [12, 0.88],
            [16, 1.02],
            [19, 1.16, 1.1],
            [0, 1.4, 0.8],
            [7, 1.42, 0.8],
            [12, 1.44, 0.9],
            [24, 1.46, 0.6],
          ],
          3.4,
        ),
        0.7,
      ),
  };
}

/** What Mậu Binh adds to the card table: thirteen cards picked, laid and swept up, and a village
 * drum for the reveal, each chi and what is worse or better than a chi. */
function thirteen(pick) {
  const { shuffle, slide } = threeCards();
  /** A drum: a skin that drops in pitch, and the slap of the stick. */
  const drum = (freq, seconds = 0.9, decay = 0.2) => {
    const out = buffer(seconds);
    const skin = osc(seconds, (t) => freq * (1 + 0.7 * Math.exp(-t / 0.028)));
    mix(out, env(skin, 0.001, decay), 0, 1);
    const over = osc(seconds, (t) => freq * 1.59 * (1 + 0.4 * Math.exp(-t / 0.02)));
    mix(out, env(over, 0.001, decay * 0.4), 0, 0.4);
    mix(out, env(biquad(noise(0.1, 131), 'lowpass', 1500), 0.0006, 0.014), 0, 0.7);
    return out;
  };
  const slap = (seed, freq = 1500) =>
    env(biquad(noise(0.12, seed), 'bandpass', freq, 0.8), 0.001, 0.02);
  return {
    pick,
    shuffle,
    // One card drawn over another.
    swap: () => {
      const out = buffer(0.3);
      const rub = biquad(noise(0.16, 141), 'bandpass', (t) => 1600 + t * 9000, 1.1);
      mix(out, env(rub, 0.05, 0.03), 0, 0.8);
      mix(out, slap(142, 2100), 0.14, 1);
      return finish(reverb(out, { wet: 0.08, size: 0.5, tail: 0.3 }), 0.5);
    },
    // Three rows laid down one after another.
    lay: () => {
      const out = buffer(0.5);
      for (const [i, at] of [0, 0.07, 0.15].entries()) {
        mix(out, slap(150 + i, 1250 - i * 130), at, 0.7 + i * 0.2);
        mix(out, env(osc(0.12, 170 - i * 14), 0.001, 0.03), at, 0.35 + i * 0.12);
      }
      return finish(reverb(out, { wet: 0.1, size: 0.5, tail: 0.3 }), 0.6);
    },
    sweep: slide,
    reveal: () => {
      const out = buffer(1.2);
      for (const [at, gain] of [
        [0, 0.55],
        [0.14, 0.65],
        [0.28, 1],
      ])
        mix(out, drum(at < 0.2 ? 118 : 88), at, gain);
      return finish(reverb(out, { wet: 0.2, size: 0.9, tail: 0.6 }), 0.7);
    },
    'chi-win': () =>
      finish(
        reverb(
          arpeggio(
            659.25,
            [
              [0, 0],
              [7, 0.075, 1.1],
            ],
            0.9,
            0.28,
          ),
          { wet: 0.22, tail: 0.6 },
        ),
        0.45,
      ),
    'chi-lose': () => {
      const out = buffer(0.5);
      mix(out, drum(104, 0.5, 0.09), 0, 0.8);
      mix(
        out,
        env(
          biquad(
            osc(0.4, (t) => 233 - t * 60, 'tri'),
            'lowpass',
            800,
          ),
          0.006,
          0.1,
        ),
        0.02,
        0.5,
      );
      return finish(reverb(out, { wet: 0.12, size: 0.6, tail: 0.3 }), 0.42);
    },
    // A wooden stamp struck down.
    foul: () => {
      const out = buffer(0.7);
      mix(out, knock(420, { q: 4, decay: 0.05, seed: 161, seconds: 0.3 }), 0, 1.3);
      mix(out, drum(74, 0.6, 0.12), 0, 0.9);
      return finish(reverb(out, { wet: 0.14, size: 0.7, tail: 0.4 }), 0.7);
    },
    // The drum, and a hand of cards sent flying.
    scoop: () => {
      const out = buffer(1.3);
      mix(out, drum(66, 1.2, 0.3), 0, 1.2);
      for (let i = 0; i < 13; i++)
        mix(
          out,
          slap(170 + i, 1500 + (i % 5) * 460),
          0.05 + 0.42 * (i / 13) ** 1.3,
          0.5 - i * 0.026,
        );
      return finish(reverb(out, { wet: 0.2, size: 0.9, tail: 0.6 }), 0.75);
    },
    special: () => {
      const notes = [
        [0, 0],
        [4, 0.09],
        [7, 0.18],
        [12, 0.27, 1.2],
        [16, 0.4, 0.8],
        [19, 0.5, 0.8],
      ];
      const out = arpeggio(587.33, notes, 2, 0.6);
      return finish(reverb(mix(out, drum(82), 0, 0.9), { wet: 0.3 }), 0.65);
    },
  };
}

/** What Bài Cào adds to the card table: a card peeled up, the deck riffled, and what a hand is. */
function threeCards() {
  return {
    // The corner bends: a soft rub that rises as the card tightens.
    peel: () => {
      const rub = biquad(noise(0.34, 91), 'bandpass', (t) => 900 + t * 4200, 1.6);
      return finish(env(rub, 0.12, 0.07), 0.32);
    },
    // Two halves riffled together, then squared with a tap.
    shuffle: () => {
      const out = buffer(0.75);
      for (let i = 0; i < 22; i++) {
        const flick = env(
          biquad(noise(0.03, 100 + i), 'bandpass', 2300 + (i % 4) * 420, 1.3),
          0.001,
          0.007,
        );
        mix(out, flick, 0.05 + 0.4 * (i / 22) ** 0.85, 0.45 + (i / 22) * 0.4);
      }
      mix(out, knock(900, { q: 5, decay: 0.03, seed: 123 }), 0.58, 0.55);
      return finish(reverb(out, { wet: 0.08, size: 0.5, tail: 0.3 }), 0.5);
    },
    // Something pushed over felt.
    slide: () =>
      finish(
        env(
          biquad(noise(0.36, 92), 'bandpass', (t) => 1500 - t * 2200, 0.8),
          0.07,
          0.09,
        ),
        0.3,
      ),
    nine: () =>
      finish(
        reverb(
          arpeggio(
            783.99,
            [
              [0, 0],
              [5, 0.07],
              [9, 0.14, 1.1],
            ],
            1.1,
            0.35,
          ),
          { wet: 0.25, tail: 0.7 },
        ),
        0.45,
      ),
    // A bù: two low, dull notes going down.
    bu: () => {
      const out = buffer(0.6);
      for (const [i, f] of [196, 147].entries())
        mix(
          out,
          env(
            biquad(
              osc(0.4, (t) => f * (1 - t * 0.12), 'tri'),
              'lowpass',
              700,
            ),
            0.008,
            0.11,
          ),
          i * 0.15,
        );
      return finish(reverb(out, { wet: 0.12, size: 0.6, tail: 0.3 }), 0.45);
    },
  };
}

/** A toy garden fight: bombs set down and going off, five elements, pickups and falling stone. */
function garden() {
  const whoosh = (seed, from, to, seconds = 0.4, q = 1.2) =>
    env(
      biquad(noise(seconds, seed), 'bandpass', (t) => from + (to - from) * (t / seconds), q),
      seconds * 0.35,
      seconds * 0.35,
    );
  const crackle = (seconds, seed, count, freq, decay = 0.012) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < count; i++) {
      const at = Math.abs(r()) ** 1.7 * seconds * 0.8;
      const snap = env(
        biquad(noise(0.06, seed + i + 1), 'bandpass', freq * (0.6 + Math.abs(r())), 2.4),
        0.0005,
        decay,
      );
      mix(out, snap, at, 1 - (at / seconds) * 0.8);
    }
    return out;
  };
  return {
    place: () => finish(knock(220, { q: 4, decay: 0.09, click: 0.6, seed: 201 }), 0.6),
    boom: () =>
      finish(reverb(boom(1.1, { seed: 202, bright: 1400 }), { wet: 0.2, size: 0.8 }), 0.9),
    // Fire: a rounder boom with a roar that rises and crackles out.
    blaze: () => {
      const out = buffer(1.4);
      mix(out, boom(1.2, { from: 130, to: 40, body: 0.38, seed: 220, bright: 1500 }), 0, 1);
      const roar = env(
        biquad(noise(1.1, 221), 'bandpass', (t) => 420 + 900 * Math.exp(-t * 3), 0.7),
        0.05,
        0.3,
      );
      mix(out, roar, 0.02, 1.1);
      mix(out, crackle(1.2, 222, 22, 2600), 0.12, 0.5);
      return finish(reverb(out, { wet: 0.16, size: 0.8, tail: 0.4 }), 0.9, 0.2);
    },
    // Water: a thump under a heavy splash.
    wave: () => {
      const out = buffer(1.2);
      mix(out, boom(0.7, { from: 110, to: 46, body: 0.16, seed: 223, bright: 500 }), 0, 0.8);
      mix(out, splash(1.1, 224), 0.01, 1.2);
      mix(out, splash(0.8, 225), 0.14, 0.6);
      return finish(reverb(out, { wet: 0.16, size: 0.8, tail: 0.4 }), 0.88, 0.2);
    },
    // Lightning: a crack, then a short roll.
    thunder: () => {
      const out = buffer(1.5);
      mix(out, env(biquad(noise(0.3, 226), 'highpass', 1400, 0.7), 0.0005, 0.035), 0, 1.2);
      mix(out, crackle(0.5, 227, 16, 3800, 0.008), 0.01, 0.8);
      mix(out, boom(1.3, { from: 95, to: 36, body: 0.42, seed: 228, bright: 1100 }), 0.03, 0.9);
      return finish(reverb(out, { wet: 0.24, size: 1.2, tail: 0.6 }), 0.88, 0.25);
    },
    crate: () => {
      const out = buffer(0.4);
      const r = random(229);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          knock(620 + Math.abs(r()) * 1300, {
            q: 5,
            decay: 0.022,
            click: 0.8,
            seed: 230 + i,
            seconds: 0.12,
          }),
          Math.abs(r()) ** 1.6 * 0.2,
          0.8,
        );
      return finish(out, 0.5);
    },
    shatter: () => {
      const out = buffer(0.7);
      mix(out, crackle(0.5, 240, 14, 5200, 0.012), 0, 0.8);
      for (let i = 0; i < 7; i++)
        mix(out, bell(2100 + ((i * 777) % 1900), 0.3, 0.07), i * 0.035, 0.2);
      return finish(reverb(out, { wet: 0.2, size: 0.6, tail: 0.3 }), 0.5);
    },
    skill: () => {
      const out = buffer(0.9);
      mix(out, whoosh(203, 400, 3200, 0.5), 0, 0.8);
      mix(
        out,
        arpeggio(
          784,
          [
            [0, 0.08],
            [4, 0.16],
            [7, 0.24],
          ],
          0.8,
          0.3,
        ),
        0,
        0.4,
      );
      return finish(reverb(out, { wet: 0.2 }), 0.65);
    },
    freeze: () => {
      const out = buffer(1);
      mix(out, env(biquad(noise(0.8, 204), 'highpass', 5000, 0.8), 0.005, 0.25), 0, 0.6);
      for (let i = 0; i < 6; i++) mix(out, bell(1800 + i * 370, 0.4, 0.12), i * 0.05, 0.25);
      return finish(reverb(out, { wet: 0.3, size: 0.7 }), 0.65);
    },
    zap: () => {
      const out = buffer(0.5);
      mix(
        out,
        env(
          osc(0.4, (t) => 120 + 80 * Math.sin(t * 900), 'square'),
          0.002,
          0.12,
        ),
        0,
        0.5,
      );
      mix(out, env(biquad(noise(0.4, 205), 'highpass', 3000, 0.7), 0.001, 0.08), 0, 0.7);
      return finish(out, 0.6);
    },
    gust: () => finish(reverb(whoosh(206, 300, 1400, 0.7, 0.8), { wet: 0.25 }), 0.7),
    dash: () => finish(whoosh(207, 900, 4200, 0.25, 1.6), 0.5),
    pickup: () =>
      finish(
        arpeggio(
          880,
          [
            [0, 0],
            [7, 0.06],
            [12, 0.12],
          ],
          0.6,
          0.25,
        ),
        0.55,
      ),
    hurt: () => {
      const out = buffer(0.4);
      mix(
        out,
        env(
          osc(0.3, (t) => 420 - t * 700, 'tri'),
          0.002,
          0.09,
        ),
        0,
        0.7,
      );
      mix(out, knock(160, { decay: 0.06, seed: 208 }), 0, 0.6);
      return finish(out, 0.6);
    },
    // Out: a slide whistle up and over, and a soft landing.
    out: () => {
      const out = buffer(0.95);
      const whistle = env(
        osc(0.6, (t) => 380 + 820 * Math.sin(Math.min(1, t / 0.6) * Math.PI), 'tri'),
        0.01,
        0.3,
      );
      mix(out, whistle, 0, 0.55);
      mix(out, knock(170, { q: 3, decay: 0.08, seed: 241 }), 0, 0.8);
      mix(out, env(biquad(noise(0.25, 242), 'bandpass', 1100, 0.8), 0.01, 0.07), 0.58, 0.7);
      return finish(reverb(out, { wet: 0.14, size: 0.7, tail: 0.3 }), 0.68);
    },
    stone: () => {
      const out = buffer(1.6);
      for (let i = 0; i < 5; i++)
        mix(out, boom(0.7, { from: 90, to: 30, seed: 209 + i, bright: 500 }), i * 0.12, 0.5);
      return finish(reverb(out, { wet: 0.25, size: 1 }), 0.85);
    },
    count: () => finish(bell(660, 0.4, 0.15), 0.45),
    go: () =>
      finish(
        arpeggio(
          660,
          [
            [0, 0],
            [7, 0.07],
          ],
          0.6,
          0.3,
        ),
        0.6,
      ),
    tick: () =>
      finish(knock(1150, { q: 12, decay: 0.03, click: 0.4, seed: 243, seconds: 0.14 }), 0.4),
    pick: () => finish(knock(1300, { decay: 0.03, seed: 214, seconds: 0.12 }), 0.4),
    win: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [4, 0.12],
              [7, 0.24],
              [12, 0.38],
            ],
            1.8,
            0.8,
          ),
          {
            wet: 0.3,
          },
        ),
        0.7,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [0, 0],
              [-3, 0.18],
              [-7, 0.36],
            ],
            1.6,
            0.6,
          ),
          { wet: 0.3 },
        ),
        0.55,
      ),
  };
}

/** Đặt Bom: a stone yard at night, so blasts are deep and ring off the walls, and crates split. */
function stoneYard() {
  const split = (seconds, seed, count) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < count; i++) {
      const at = Math.abs(r()) ** 1.6 * seconds * 0.5;
      const crack = knock(520 + Math.abs(r()) * 1500, {
        q: 5,
        decay: 0.022,
        click: 0.9,
        seed: seed + i + 1,
        seconds: 0.12,
      });
      mix(out, crack, at, 0.9 - (at / seconds) * 0.9);
    }
    return out;
  };
  return {
    place: () => {
      const out = buffer(0.5);
      mix(out, knock(170, { q: 5, decay: 0.07, click: 0.7, seed: 301 }), 0, 1);
      const hiss = env(biquad(noise(0.42, 302), 'highpass', 4200, 0.8), 0.03, 0.12);
      mix(out, hiss, 0.05, 0.16);
      return finish(out, 0.6);
    },
    boom: () => {
      const out = buffer(1.3);
      mix(out, boom(1.2, { from: 150, to: 34, body: 0.3, seed: 303, bright: 1900 }), 0, 1);
      mix(out, env(biquad(noise(0.2, 304), 'highpass', 1800, 0.7), 0.0008, 0.03), 0, 0.5);
      return finish(reverb(out, { wet: 0.24, size: 1.1, tail: 0.7 }), 0.9, 0.25);
    },
    crate: () => finish(reverb(split(0.4, 305, 13), { wet: 0.12, size: 0.6, tail: 0.3 }), 0.55),
    hurt: () => {
      const out = buffer(0.4);
      mix(
        out,
        env(
          osc(0.32, (t) => 520 * Math.exp(-t * 5) + 120, 'tri'),
          0.002,
          0.09,
        ),
        0,
        0.8,
      );
      mix(out, knock(150, { q: 3, decay: 0.07, seed: 330 }), 0, 0.8);
      return finish(out, 0.65);
    },
    out: () => {
      const out = buffer(1);
      mix(
        out,
        env(
          osc(0.6, (t) => 300 + 900 * Math.sin(Math.min(1, t / 0.6) * Math.PI), 'tri'),
          0.01,
          0.3,
        ),
        0,
        0.5,
      );
      mix(out, knock(140, { q: 3, decay: 0.09, seed: 331 }), 0, 0.9);
      mix(out, env(biquad(noise(0.3, 332), 'bandpass', 900, 0.8), 0.01, 0.09), 0.58, 0.8);
      return finish(reverb(out, { wet: 0.18, size: 0.8, tail: 0.5 }), 0.7);
    },
    count: () => {
      const out = buffer(0.4);
      mix(out, knock(880, { q: 14, decay: 0.07, click: 0.3, seed: 333 }), 0, 1);
      mix(out, bell(440, 0.4, 0.12), 0, 0.4);
      return finish(out, 0.5);
    },
    go: () =>
      finish(
        reverb(
          arpeggio(
            587.33,
            [
              [0, 0],
              [7, 0.07],
              [12, 0.14],
            ],
            0.7,
            0.35,
          ),
          { wet: 0.2, tail: 0.5 },
        ),
        0.65,
      ),
    tick: () =>
      finish(knock(1250, { q: 12, decay: 0.03, click: 0.4, seed: 334, seconds: 0.14 }), 0.4),
    win: () =>
      finish(
        reverb(
          arpeggio(
            440,
            [
              [0, 0],
              [4, 0.11],
              [7, 0.22],
              [12, 0.36],
              [7, 0.52],
              [16, 0.64],
            ],
            2,
            0.8,
          ),
          { wet: 0.28 },
        ),
        0.7,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            349.23,
            [
              [0, 0],
              [-2, 0.2],
              [-5, 0.42],
            ],
            1.7,
            0.6,
          ),
          { wet: 0.3 },
        ),
        0.5,
      ),
  };
}

/** Cờ Đam: turned discs on an inlaid board, that jump, tumble into a tray and are crowned. */
function draughts() {
  const { castle, check, promote, ...rest } = boardGame(1.2, 0.8);
  return {
    ...rest,
    land: () => {
      const out = buffer(0.45);
      mix(out, woodPiece(61, 0.95, 1.3), 0, 1);
      mix(out, knock(190, { q: 3, decay: 0.05, click: 0.05, seed: 62, seconds: 0.25 }), 0, 0.7);
      return finish(reverb(out, { wet: 0.12, size: 0.6 }), 0.85);
    },
    tray: () => {
      const out = buffer(0.6);
      for (const [i, at] of [0, 0.075, 0.125, 0.16].entries())
        mix(out, woodPiece(63 + i, 1.35 + i * 0.07, 0.6), at, 0.8 * 0.55 ** i);
      return finish(reverb(out, { wet: 0.14, size: 0.6 }), 0.5);
    },
    combo: () => finish(reverb(arpeggio(523.25, [[0, 0]], 0.8, 0.22), { wet: 0.25 }), 0.45),
    crown: () => {
      const notes = [
        [0, 0.04],
        [4, 0.11],
        [7, 0.18],
        [12, 0.25],
        [16, 0.34, 0.7],
      ];
      const out = arpeggio(659.25, notes, 1.4, 0.4);
      return finish(reverb(mix(out, woodPiece(67, 1, 1.2), 0, 1.4), { wet: 0.28 }), 0.7);
    },
  };
}

/** Thick wooden discs slapped down on a rosewood board: carried, galloping, fired and thrown over. */
function discs() {
  const room = { wet: 0.13, size: 0.7 };
  /** A disc brought down flat: a hard click, then the board's hollow answer. */
  const slap = (seed, pitch, weight) => {
    const out = buffer(0.45);
    mix(out, woodPiece(seed, pitch * 0.86, weight * 1.5), 0, 1);
    mix(out, knock(760 * pitch, { q: 6, decay: 0.028, click: 0.35, seed: seed + 7 }), 0.002, 0.55);
    mix(out, env(osc(0.4, 112 * pitch), 0.002, 0.06 * weight), 0.004, 0.45);
    return out;
  };
  return {
    slide: () => {
      const wood = biquad(noise(0.3, 401), 'bandpass', (t) => 1100 - t * 1400, 0.9);
      return finish(biquad(env(wood, 0.05, 0.08, 0.07), 'lowpass', 2200), 0.17);
    },
    land: () => finish(reverb(slap(402, 1, 0.9), room), 0.75),
    jump: () => {
      const out = buffer(0.5);
      // Two hooves, then air.
      mix(out, woodPiece(404, 1.5, 0.6), 0, 0.6);
      mix(out, woodPiece(405, 1.35, 0.7), 0.085, 0.8);
      const air = biquad(noise(0.3, 406), 'bandpass', (t) => 700 + t * 2600, 1);
      mix(out, env(air, 0.09, 0.06), 0.1, 0.4);
      return finish(out, 0.32);
    },
    fire: () => {
      const out = buffer(0.9);
      mix(out, boom(0.8, { from: 170, to: 48, body: 0.17, seed: 407, bright: 1500 }), 0, 1);
      mix(out, env(biquad(noise(0.2, 408), 'highpass', 1500, 0.7), 0.0008, 0.025), 0, 0.45);
      return finish(reverb(out, { wet: 0.18, size: 0.9, tail: 0.5 }), 0.72, 0.2);
    },
    capture: () => {
      const out = buffer(0.6);
      mix(out, slap(409, 1.3, 0.9), 0, 0.8);
      mix(out, slap(410, 0.78, 1.5), 0.024, 1);
      return finish(reverb(out, { wet: 0.18, size: 0.8 }), 0.92);
    },
    tray: () => {
      const out = buffer(0.6);
      for (const [i, at] of [0, 0.08, 0.135, 0.17, 0.195].entries())
        mix(out, woodPiece(411 + i, 1.3 + i * 0.06, 0.6), at, 0.62 ** i);
      return finish(reverb(out, room), 0.45);
    },
    river: () => {
      const out = buffer(0.8);
      for (const [at, from, gain] of [
        [0, 480, 1],
        [0.09, 720, 0.7],
        [0.2, 610, 0.45],
      ]) {
        const drop = osc(0.2, (t) => from * (1 + 5 * t));
        mix(out, env(drop, 0.004, 0.035), at, gain);
      }
      const wash = biquad(noise(0.6, 416), 'bandpass', (t) => 1500 - t * 1200, 0.8);
      mix(out, env(wash, 0.05, 0.13), 0, 0.5);
      return finish(reverb(out, { wet: 0.25, size: 0.9 }), 0.36);
    },
    setup: () => {
      const out = buffer(1.3);
      const r = random(417);
      for (let i = 0; i < 18; i++) {
        const at = 0.18 + i * 0.036 + Math.abs(r()) * 0.02;
        mix(out, woodPiece(418 + i, 0.95 + r() * 0.16, 0.9), at, 0.35 + Math.abs(r()) * 0.4);
      }
      return finish(reverb(out, room), 0.5);
    },
    topple: () => {
      const out = buffer(1.2);
      mix(out, slap(440, 0.72, 1.6), 0, 1);
      // Rolls round on its rim, quicker and quicker, until it lies flat.
      let at = 0.13;
      for (let i = 0; i < 12; i++) {
        mix(out, woodPiece(441 + i, 0.9 + i * 0.03, 0.6), at, 0.42 * 0.88 ** i);
        at += 0.085 * 0.86 ** i;
      }
      return finish(reverb(out, { wet: 0.18, size: 0.8 }), 0.85);
    },
  };
}

/** Caro's paper and pens; its cues and jingles are recorded. The strokes last as long as those the client
 * draws (`X_MS`, `O_MS` and `strikeOf` in `games/caro/client/strokes.ts`). */
function notebook() {
  /** A ballpoint dragged over paper on a desk: it touches down, then hisses with its speed. */
  const scratch = (seconds, seed, { pitch = 1, press = 1, turns = 0 } = {}) => {
    const out = buffer(seconds + 0.12);
    const grit = noise(seconds, seed);
    const slip = biquad(noise(seconds, seed + 1), 'lowpass', 150);
    for (let i = 0; i < grit.length; i++) {
      const t = i / grit.length;
      const speed = Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)) ** 0.7;
      const curl = turns ? 0.72 + 0.28 * Math.cos(2 * Math.PI * turns * t) : 1;
      grit[i] *= speed * curl * (0.55 + Math.min(1.4, Math.abs(slip[i]) * 9));
    }
    mix(out, biquad(grit, 'bandpass', 3100 * pitch, 0.9), 0, 1);
    mix(out, biquad(grit, 'bandpass', 1150 * pitch, 1.4), 0, 0.7);
    // The desk under the paper answers.
    mix(out, biquad(grit, 'lowpass', 320), 0, 0.9 * press);
    mix(
      out,
      env(
        osc(0.09, (t) => 210 - t * 700),
        0.001,
        0.018,
      ),
      0,
      0.42 * press,
    );
    mix(
      out,
      knock(1900 * pitch, { q: 4, decay: 0.008, click: 0.7, seed: seed + 2 }),
      0,
      0.22 * press,
    );
    return out;
  };
  /** Paper that bends: many small cracks over a soft rush. */
  const rustle = (seconds, seed, { from = 1400, to = 3800, cracks = 26 } = {}) => {
    const out = buffer(seconds + 0.1);
    const air = biquad(
      noise(seconds, seed),
      'bandpass',
      (t) => from + ((to - from) * t) / seconds,
      0.8,
    );
    for (let i = 0; i < air.length; i++) air[i] *= Math.sin((Math.PI * i) / air.length) ** 1.3;
    mix(out, air, 0, 0.55);
    const r = random(seed + 9);
    for (let i = 0; i < cracks; i++) {
      const at = (0.04 + 0.9 * Math.abs(r())) * seconds;
      const crack = env(noise(0.03, seed + 20 + i), 0.0004, 0.003 + Math.abs(r()) * 0.005);
      mix(
        out,
        biquad(crack, 'bandpass', 1500 + Math.abs(r()) * 4200, 1.6),
        at,
        0.35 + Math.abs(r()) * 0.6,
      );
    }
    return out;
  };
  const room = { wet: 0.07, size: 0.6, tail: 0.5 };
  return {
    'pen-x': () => {
      const out = buffer(0.5);
      mix(out, scratch(0.125, 401), 0, 1);
      mix(out, scratch(0.125, 405, { pitch: 1.1, press: 1.15 }), 0.175, 1);
      return finish(reverb(out, room), 0.62, 0.04);
    },
    'pen-o': () => finish(reverb(scratch(0.28, 411, { pitch: 0.86, turns: 2 }), room), 0.6, 0.04),
    'pen-strike': () =>
      finish(reverb(scratch(0.43, 421, { pitch: 0.94, press: 1.7 }), room), 0.8, 0.05),
    marker: () => {
      const out = buffer(0.45);
      const felt = biquad(noise(0.32, 431), 'bandpass', (t) => 900 + t * 900, 1.1);
      for (let i = 0; i < felt.length; i++) felt[i] *= Math.sin((Math.PI * i) / felt.length) ** 0.5;
      mix(out, felt, 0, 1);
      mix(
        out,
        env(
          osc(0.3, (t) => 1650 + 420 * Math.sin(t * 21)),
          0.05,
          0.09,
        ),
        0.02,
        0.07,
      );
      return finish(out, 0.42, 0.05);
    },
    doodle: () => {
      const out = buffer(1.4);
      const r = random(440);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          scratch(0.09, 441 + i * 3, { pitch: 1.05 + r() * 0.2, press: 0.6 }),
          i * 0.105,
          0.8,
        );
      return finish(reverb(out, room), 0.36, 0.06);
    },
    unfold: () => {
      const out = buffer(0.85);
      mix(out, rustle(0.5, 461), 0, 1);
      mix(
        out,
        env(
          osc(0.2, (t) => 150 - t * 260),
          0.002,
          0.035,
        ),
        0.47,
        0.5,
      );
      mix(out, biquad(env(noise(0.1, 467), 0.001, 0.018), 'lowpass', 1300), 0.47, 1);
      return finish(reverb(out, room), 0.6, 0.06);
    },
    sheet: () => {
      const out = buffer(1);
      mix(out, rustle(0.56, 481, { from: 3200, to: 1100, cracks: 12 }), 0, 1);
      mix(out, biquad(env(noise(0.16, 489), 0.002, 0.03), 'lowpass', 900), 0.5, 1.1);
      return finish(reverb(out, room), 0.5, 0.06);
    },
    'pens-swap': () => {
      const out = buffer(0.9);
      const clack = (at, pitch, seed) => {
        mix(out, knock(1500 * pitch, { q: 7, decay: 0.022, click: 0.5, seed }), at, 0.9);
        mix(out, knock(430 * pitch, { q: 5, decay: 0.035, click: 0.1, seed: seed + 1 }), at, 0.7);
      };
      clack(0.5, 1, 491);
      clack(0.555, 1.12, 494);
      clack(0.62, 1.2, 497);
      return finish(reverb(out, room), 0.5, 0.05);
    },
  };
}

/** Sudoku's page: a ballpoint and a pencil on newsprint, an eraser, a rubber stamp and pages turned. */
function morningPaper() {
  /** One stroke of a point over rough paper on wood. */
  const stroke = (seconds, seed, { pitch = 1, press = 1 } = {}) => {
    const out = buffer(seconds + 0.12);
    const grit = noise(seconds, seed);
    const slip = biquad(noise(seconds, seed + 1), 'lowpass', 170);
    for (let i = 0; i < grit.length; i++) {
      const t = i / grit.length;
      grit[i] *=
        Math.sin(Math.PI * (0.08 + t * 0.92)) ** 0.7 * (0.5 + Math.min(1.4, Math.abs(slip[i]) * 9));
    }
    mix(out, biquad(grit, 'bandpass', 2700 * pitch, 0.9), 0, 1);
    mix(out, biquad(grit, 'bandpass', 1050 * pitch, 1.4), 0, 0.75);
    mix(out, biquad(grit, 'lowpass', 340), 0, 0.8 * press);
    mix(
      out,
      knock(420, { q: 3, decay: 0.014, click: 0.4, seed: seed + 2, seconds: 0.1 }),
      0,
      0.4 * press,
    );
    return out;
  };
  const written = (lengths, seed, peak, options) => {
    const out = buffer(lengths.reduce((sum, s) => sum + s + 0.03, 0.15));
    let at = 0;
    for (const [i, seconds] of lengths.entries()) {
      mix(out, stroke(seconds, seed + i * 5, options), at, 1);
      at += seconds + 0.03;
    }
    return finish(reverb(out, { wet: 0.06, size: 0.6, tail: 0.4 }), peak, 0.04);
  };
  const pencil = { pitch: 0.72, press: 0.5 };
  const bells = (notes, seconds, decay, peak) =>
    finish(reverb(arpeggio(523.25, notes, seconds, decay), { wet: 0.26 }), peak);
  return {
    write: () => written([0.16], 951, 0.5),
    'write-2': () => written([0.11, 0.08], 961, 0.5),
    'write-3': () => written([0.2], 971, 0.46, { pitch: 1.08 }),
    note: () => written([0.075], 981, 0.3, pencil),
    'note-2': () => written([0.05, 0.05], 984, 0.28, pencil),
    pencil: () => written([0.05, 0.06, 0.05, 0.07, 0.05, 0.06, 0.05], 991, 0.34, pencil),
    // Rubber rubs to and fro.
    erase: () => {
      const out = buffer(0.36);
      for (let i = 0; i < 3; i++) {
        const rub = biquad(noise(0.09, 1011 + i), 'bandpass', 620 + (i % 2) * 190, 1.2);
        for (let k = 0; k < rub.length; k++) rub[k] *= Math.sin((Math.PI * k) / rub.length);
        mix(out, rub, i * 0.08, 1 - i * 0.2);
      }
      return finish(out, 0.4, 0.04);
    },
    clash: () => {
      const out = buffer(0.3);
      mix(out, knock(230, { q: 5, decay: 0.05, click: 0.2, seed: 1021 }), 0, 1);
      mix(out, knock(205, { q: 5, decay: 0.05, click: 0.2, seed: 1022, seconds: 0.2 }), 0.08, 0.8);
      return finish(out, 0.36);
    },
    full: () =>
      bells(
        [
          [7, 0],
          [12, 0.08],
        ],
        0.9,
        0.2,
        0.34,
      ),
    hint: () =>
      bells(
        [
          [4, 0],
          [9, 0.11],
        ],
        1,
        0.26,
        0.38,
      ),
    page: () => {
      const seconds = 0.42;
      const out = buffer(0.7);
      const air = biquad(noise(seconds, 1031), 'bandpass', (t) => 1500 + 3600 * t, 0.8);
      for (let i = 0; i < air.length; i++) air[i] *= Math.sin((Math.PI * i) / air.length) ** 1.4;
      mix(out, air, 0, 0.6);
      const r = random(1033);
      for (let i = 0; i < 16; i++)
        mix(
          out,
          biquad(
            env(noise(0.03, 1040 + i), 0.0004, 0.005),
            'bandpass',
            1500 + Math.abs(r()) * 3600,
            1.6,
          ),
          Math.abs(r()) * seconds * 0.9,
          0.3 + Math.abs(r()) * 0.4,
        );
      mix(out, biquad(env(noise(0.12, 1060), 0.002, 0.024), 'lowpass', 900), 0.38, 0.8);
      return finish(out, 0.42, 0.05);
    },
    // The stamp comes down on the table through the paper, and its rubber lets go.
    stamp: () => {
      const out = buffer(0.6);
      mix(
        out,
        env(
          osc(0.3, (t) => 78 + 90 * Math.exp(-t * 60)),
          0.001,
          0.07,
        ),
        0,
        1,
      );
      mix(out, knock(360, { q: 3, decay: 0.03, click: 0.5, seed: 1071 }), 0, 0.8);
      mix(out, biquad(env(noise(0.06, 1073), 0.004, 0.014), 'bandpass', 1300, 1.2), 0.2, 0.3);
      return finish(reverb(out, { wet: 0.12, size: 0.6, tail: 0.4 }), 0.7);
    },
    done: () =>
      bells(
        [
          [0, 0],
          [4, 0.11],
          [7, 0.22],
          [12, 0.33],
          [9, 0.48, 0.7],
          [16, 0.6, 1.1],
        ],
        2.1,
        0.55,
        0.5,
      ),
  };
}

/** Tiến Lên's newer sounds; the rest of its set is recorded. */
function lacquerTable() {
  const flick = (seed, freq) => env(biquad(noise(0.1, seed), 'bandpass', freq, 0.9), 0.002, 0.018);
  return {
    'tien-len-flip': () => {
      const out = buffer(0.62);
      for (let i = 0; i < 13; i++)
        mix(out, flick(301 + i, 1900 + i * 110), i * 0.024 + 0.06, 0.5 + (i % 3) * 0.14);
      return finish(reverb(out, { wet: 0.1, size: 0.5 }), 0.5);
    },
    'tien-len-tick': () => finish(knock(1500, { decay: 0.022, seed: 320 }), 0.32),
    'tien-len-whoosh': () => {
      const out = buffer(0.46);
      for (const [seed, freq, gain] of [
        [331, 520, 0.8],
        [332, 1100, 0.6],
        [333, 2300, 0.35],
      ])
        mix(out, env(biquad(noise(0.44, seed), 'bandpass', freq, 1.4), 0.24, 0.05), 0, gain);
      return finish(out, 0.42);
    },
  };
}

/** Bắn Trứng: a cardboard tube, eggs and fruit, and a firecracker. */
function eggs() {
  /** A dull thump of board. */
  const board = (freq, seconds, seed) => {
    const out = buffer(seconds);
    mix(out, knock(freq, { q: 5, decay: 0.05, click: 0.5, seed, seconds: 0.2 }), 0, 1);
    mix(out, env(biquad(noise(0.16, seed + 1), 'lowpass', freq * 4), 0.001, 0.03), 0, 0.7);
    return out;
  };
  return {
    bounce: () => finish(board(320, 0.2, 405), 0.3),
    swap: () => {
      const out = buffer(0.24);
      mix(out, knock(700, { q: 5, decay: 0.02, seed: 410, seconds: 0.1 }), 0, 0.8);
      mix(out, knock(940, { q: 5, decay: 0.02, seed: 411, seconds: 0.1 }), 0.07, 1);
      return finish(out, 0.34);
    },
    hold: () => {
      const out = buffer(1);
      mix(out, bell(1318.5, 0.6, 0.2), 0, 0.6);
      mix(out, bell(1760, 0.8, 0.28), 0.11, 0.6);
      return finish(reverb(out, { wet: 0.2 }), 0.4);
    },
    level: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [4, 0.09],
              [7, 0.18],
              [12, 0.27, 1.1],
            ],
            1.4,
            0.45,
          ),
          { wet: 0.22 },
        ),
        0.55,
      ),
    danger: () => {
      const out = buffer(0.4);
      mix(
        out,
        env(
          osc(0.14, (t) => 96 - t * 120),
          0.004,
          0.05,
        ),
        0,
        1,
      );
      mix(
        out,
        env(
          osc(0.14, (t) => 82 - t * 110),
          0.004,
          0.05,
        ),
        0.15,
        0.7,
      );
      mix(out, board(210, 0.2, 471), 0, 0.25);
      return finish(out, 0.5);
    },
  };
}

/** Mạt chược tiles: hard resin on felt over wood, and the clatter of many. */
function mahjong() {
  return {
    tick: () => finish(knock(1500, { decay: 0.022, seed: 870 }), 0.32),
  };
}

/** Cúp Điện: porcelain boxes, mains hum, lamps, and a breaker that drops. */
function powerLines() {
  /** Porcelain on iron: a short, dry ring. */
  const china = (freq, seed, decay = 0.03) =>
    mix(
      knock(freq, { q: 12, decay, click: 0.35, seed, seconds: 0.2 }),
      env(osc(0.2, freq * 2.76), 0.0006, decay * 0.7),
      0,
      0.25,
    );
  /** Mains: 100 Hz and what rides on it. */
  const mains = (seconds, amount) => {
    const out = buffer(seconds);
    for (const [ratio, gain] of [
      [1, 1],
      [2, 0.7],
      [3, 0.35],
      [6, 0.2],
    ])
      mix(out, osc(seconds, 100 * ratio), 0, gain);
    return drive(out, amount);
  };
  return {
    hum: () => {
      const out = env(biquad(mains(0.7, 1.4), 'lowpass', 900), 0.09, 0.16, 0.08);
      mix(out, env(biquad(noise(0.4, 917), 'highpass', 5200), 0.04, 0.05), 0.02, 0.05);
      return finish(out, 0.2);
    },
    lamp: () => {
      const out = buffer(0.8);
      mix(out, china(2600, 919, 0.008), 0, 0.5);
      mix(out, bell(1318.5, 0.75, 0.22), 0.02, 0.55);
      mix(out, bell(1976, 0.6, 0.12), 0.03, 0.2);
      return finish(reverb(out, { wet: 0.2, size: 0.8, tail: 0.4 }), 0.3);
    },
    win: () => {
      const out = buffer(2.6);
      mix(out, env(biquad(mains(1, 1.4), 'lowpass', 700), 0.2, 0.25, 0.15), 0, 0.16);
      mix(
        out,
        arpeggio(
          392,
          [
            [0, 0],
            [4, 0.11],
            [7, 0.22],
            [12, 0.33, 1.1],
            [16, 0.52, 0.7],
            [19, 0.63, 0.6],
            [24, 0.74, 0.5],
          ],
          2.5,
          0.75,
        ),
        0.05,
        0.7,
      );
      return finish(reverb(out, { wet: 0.32 }), 0.6);
    },
    bulb: () => {
      const out = buffer(0.6);
      mix(out, china(2100, 927, 0.01), 0, 0.6);
      mix(out, bell(1046.5, 0.55, 0.2), 0.01, 0.6);
      return finish(reverb(out, { wet: 0.18, size: 0.7, tail: 0.3 }), 0.34);
    },
    tap: () => finish(china(1150, 929, 0.02), 0.26),
  };
}

/** Vựa Lúa: leaves, and a zither for a new level alone; earth, water, straw, wood and coins are recorded. */
function riceFarm() {
  /** One plucked string that settles down onto its note. */
  const pluck = (freq, seconds, seed) => {
    const out = buffer(seconds);
    const bend = (k) => (t) => freq * k * (1 + 0.018 * Math.exp(-t * 26));
    mix(out, env(osc(seconds, bend(1), 'tri'), 0.002, 0.34), 0, 0.8);
    mix(out, env(osc(seconds, bend(2.003)), 0.001, 0.2), 0, 0.42);
    mix(out, env(osc(seconds, bend(3.01)), 0.001, 0.1), 0, 0.26);
    mix(out, env(osc(seconds, bend(5.02)), 0.001, 0.045), 0, 0.14);
    mix(out, env(biquad(noise(0.03, seed), 'highpass', 2600), 0.0005, 0.005), 0, 0.3);
    return out;
  };
  const tune = (root, notes, seconds, wet = 0.24) => {
    const out = buffer(seconds);
    for (const [semi, at, gain = 1] of notes)
      mix(out, pluck(root * 2 ** (semi / 12), seconds - at, 700 + at * 100), at, gain);
    return reverb(out, { wet, size: 1 });
  };
  const rustle = (seconds, from, to, seed, decay) =>
    env(
      biquad(noise(seconds, seed), 'bandpass', (t) => from + ((to - from) * t) / seconds, 0.9),
      seconds * 0.12,
      decay,
    );
  return {
    /** A new branch: leaves that open, and no notes, for it is heard often. The rest is recorded. */
    bloom: () => {
      const out = buffer(0.7);
      mix(out, rustle(0.55, 900, 2600, 875, 0.15), 0, 0.6);
      mix(out, rustle(0.4, 1500, 3200, 877, 0.1), 0.16, 0.35);
      return finish(out, 0.2);
    },
    level: () =>
      finish(
        tune(
          392,
          [
            [0, 0],
            [5, 0.1],
            [7, 0.2],
            [12, 0.3],
            [17, 0.42],
            [19, 0.54],
            [24, 0.68],
            [12, 0.68, 0.6],
          ],
          2.2,
          0.3,
        ),
        0.68,
      ),
  };
}

/** A sidewalk bánh mì cart: coals, a bread knife, wax paper, coins and a guitar on the pavement. */
function sandwiches() {
  /** One soft nylon string. */
  const string = (freq, seconds, seed) => {
    const out = buffer(seconds);
    mix(out, env(osc(seconds, freq, 'tri'), 0.003, 0.3), 0, 0.7);
    mix(out, env(osc(seconds, freq * 2), 0.002, 0.16), 0, 0.4);
    mix(out, env(osc(seconds, freq * 3.01), 0.001, 0.07), 0, 0.2);
    mix(out, env(biquad(noise(0.03, seed), 'bandpass', 1900, 1), 0.0005, 0.006), 0, 0.4);
    return out;
  };
  const tune = (root, notes, seconds, wet = 0.2) => {
    const out = buffer(seconds);
    for (const [semi, at, gain = 1] of notes)
      mix(out, string(root * 2 ** (semi / 12), seconds - at, 900 + at * 100), at, gain);
    return reverb(out, { wet, size: 0.9 });
  };
  return {
    buy: () => {
      const out = buffer(0.5);
      mix(out, knock(240, { q: 5, decay: 0.05, click: 0.4, seed: 1231 }), 0, 0.8);
      const notes = [
        [0, 0],
        [7, 0.06],
      ];
      return finish(mix(out, tune(392, notes, 0.48, 0.12), 0.01, 0.8), 0.45);
    },
    drop: () => {
      const out = buffer(0.22);
      mix(
        out,
        env(
          osc(0.2, (t) => 210 - t * 500),
          0.002,
          0.04,
        ),
        0,
        0.9,
      );
      mix(out, env(biquad(noise(0.12, 1241), 'lowpass', 1300), 0.002, 0.025), 0, 0.6);
      return finish(out, 0.5);
    },
    lift: () => {
      const out = env(
        osc(0.16, (t) => 320 + t * 1500),
        0.006,
        0.035,
      );
      return finish(out, 0.3);
    },
    near: () => {
      const notes = [
        [0, 0],
        [4, 0.11],
        [6, 0.24],
        [6, 0.36, 0.7],
      ];
      return finish(tune(440, notes, 1.1, 0.26), 0.45);
    },
    find: () => {
      const notes = [
        [0, 0],
        [4, 0.09],
        [7, 0.18],
        [12, 0.27],
        [9, 0.42],
        [12, 0.52],
        [16, 0.62, 1.1],
        [0, 0.62, 0.7],
        [7, 0.62, 0.7],
      ];
      const out = tune(392, notes, 2, 0.3);
      mix(out, bell(3136, 1.2, 0.4), 0.64, 0.12);
      return finish(out, 0.62);
    },
    heart: () => {
      const notes = [
        [0, 0],
        [5, 0.09],
        [9, 0.18],
        [12, 0.3],
      ];
      return finish(tune(466.16, notes, 1.2, 0.28), 0.5);
    },
    open: () => {
      const notes = [
        [0, 0],
        [4, 0.02],
        [7, 0.04],
        [12, 0.2],
        [16, 0.32],
      ];
      return finish(tune(329.63, notes, 1.5, 0.26), 0.55);
    },
    no: () => {
      const out = env(
        biquad(
          osc(0.2, (t) => 190 - t * 220, 'tri'),
          'lowpass',
          800,
        ),
        0.004,
        0.06,
      );
      return finish(out, 0.4);
    },
  };
}

/** Lò Pháo Hoa: shells far up in the night, the plucks a chain climbs by, and the crowd on the bank. */
function fireworks() {
  return {
    note: () => {
      // A zither's string: bright at the pluck, soft after it.
      const out = buffer(0.7);
      for (const [ratio, gain, decay] of [
        [1, 1, 0.2],
        [2, 0.5, 0.13],
        [3, 0.26, 0.08],
        [4.02, 0.14, 0.05],
        [6.1, 0.07, 0.025],
      ])
        mix(out, env(osc(0.7, 392 * ratio), 0.0012, decay), 0, gain);
      return finish(reverb(out, { wet: 0.22, tail: 0.5 }), 0.42);
    },
    found: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [7, 0.08],
              [12, 0.16],
              [16, 0.24, 1.1],
              [19, 0.32, 0.8],
            ],
            1.4,
            0.45,
          ),
          { wet: 0.28 },
        ),
        0.5,
      ),
    buy: () => {
      const out = buffer(0.4);
      mix(out, knock(420, { q: 4, decay: 0.03, seed: 891 }), 0, 0.8);
      mix(
        out,
        arpeggio(
          783.99,
          [
            [0, 0],
            [5, 0.06],
          ],
          0.34,
          0.12,
        ),
        0.04,
        0.5,
      );
      return finish(out, 0.45);
    },
    no: () =>
      finish(
        biquad(
          mix(knock(210, { seed: 893, seconds: 0.3 }), knock(180, { seed: 895 }), 0.08, 0.9),
          'lowpass',
          1300,
        ),
        0.4,
      ),
    tick: () => finish(knock(880, { q: 14, decay: 0.035, click: 0.6, seed: 897 }), 0.4),
    roar: () => {
      // A beast's throat over a swarm of rotors.
      const long = 1.7;
      const out = buffer(long);
      const throat = (t) =>
        74 + 46 * Math.sin(Math.min(1, t / 0.5) * 1.6) - 34 * Math.max(0, t - 0.6);
      const growl = osc(long, (t) => throat(t) * (1 + 0.07 * Math.sin(t * 160)), 'saw');
      mix(
        growl,
        osc(long, (t) => throat(t) * 1.51, 'saw'),
        0,
        0.6,
      );
      mix(growl, noise(long, 903), 0, 0.5);
      for (const [formant, q, gain] of [
        [420, 2.2, 1],
        [980, 3, 0.6],
        [2100, 3, 0.22],
      ])
        mix(
          out,
          biquad(growl, 'bandpass', (t) => formant * (0.8 + 0.5 * Math.sin(t * 2.1)), q),
          0,
          gain,
        );
      env(out, 0.12, 0.42, 0.55);
      const rotors = biquad(
        osc(long, (t) => 212 + 26 * t, 'saw'),
        'bandpass',
        1300,
        1.4,
      );
      mix(out, env(rotors, 0.3, 0.4, 0.7), 0, 0.12);
      return finish(reverb(out, { wet: 0.32, size: 1.2, tail: 0.9 }), 0.7, 0.4);
    },
    gulp: () => {
      const out = buffer(0.36);
      mix(
        out,
        env(
          osc(0.3, (t) => 170 + 380 * Math.exp(-((t - 0.1) ** 2) / 0.0022)),
          0.008,
          0.07,
        ),
        0,
        1,
      );
      mix(out, knock(250, { seed: 905, seconds: 0.2 }), 0.13, 0.7);
      return finish(biquad(out, 'lowpass', 1500), 0.45);
    },
    splash: () => {
      const long = 1.1;
      const out = biquad(noise(long, 907), 'bandpass', (t) => 3200 - 2000 * Math.min(1, t), 0.8);
      return finish(reverb(env(out, 0.06, 0.24, 0.2), { wet: 0.25 }), 0.4, 0.3);
    },
    zap: () => {
      // A drone's motor chokes and dies.
      const long = 0.55;
      const out = env(
        osc(long, (t) => 620 * Math.exp(-t * 3.4) + 60, 'saw'),
        0.003,
        0.15,
      );
      mix(out, env(biquad(noise(0.2, 909), 'highpass', 2600), 0.001, 0.03), 0, 0.9);
      return finish(biquad(out, 'lowpass', 3400), 0.42);
    },
    gong: () => {
      const out = buffer(3.2);
      for (const [ratio, gain, decay] of [
        [1, 1, 1.4],
        [1.48, 0.5, 1],
        [2.03, 0.55, 0.8],
        [2.77, 0.3, 0.5],
        [3.6, 0.2, 0.32],
      ])
        mix(
          out,
          env(
            osc(3.2, (t) => 98 * ratio * (1 - 0.012 * Math.min(1, t * 2))),
            0.012,
            decay,
          ),
          0,
          gain,
        );
      mix(out, env(biquad(noise(0.3, 899), 'lowpass', 900), 0.002, 0.05), 0, 0.7);
      return finish(reverb(out, { wet: 0.3, tail: 1 }), 0.8, 0.5);
    },
  };
}

/** Đàn Kiến Tha Mồi: very small things on a big floor, with a kalimba and a hand drum for the colony. */
function ants() {
  /** A kalimba tine: a clean note, a short high overtone and the thumb leaving it. */
  const tine = (freq, seconds, decay = 0.32) => {
    const out = buffer(seconds);
    mix(out, env(osc(seconds, freq), 0.002, decay), 0, 0.8);
    mix(out, env(osc(seconds, freq * 2), 0.001, decay * 0.4), 0, 0.12);
    mix(out, env(osc(seconds, freq * 5.42), 0.001, 0.03), 0, 0.22);
    mix(
      out,
      knock(freq * 1.5, { q: 3, decay: 0.008, click: 0.6, seed: 3301, seconds: 0.05 }),
      0,
      0.2,
    );
    return out;
  };
  const tune = (root, notes, seconds, wet = 0.22) => {
    const out = buffer(seconds);
    for (const [semi, at, gain = 1] of notes)
      mix(out, tine(root * 2 ** (semi / 12), seconds - at), at, gain);
    return reverb(out, { wet, size: 0.9, tail: 0.6 });
  };
  /** Many small feet: dry ticks at random moments between `from` and `to`. */
  const feet = (out, count, from, to, seed, gain = 0.4) => {
    const r = random(seed);
    for (let i = 0; i < count; i++) {
      const tick = knock(2600 + r() * 1300, {
        q: 5,
        decay: 0.005,
        click: 0.6,
        seed: seed + i,
        seconds: 0.03,
      });
      mix(out, tick, from + Math.abs(r()) * (to - from), gain * (0.4 + Math.abs(r()) * 0.6));
    }
    return out;
  };
  const drum = (freq, seconds = 0.5) => {
    const out = buffer(seconds);
    mix(
      out,
      env(
        osc(seconds, (t) => freq * (1 + 0.5 * Math.exp(-t * 34))),
        0.002,
        0.13,
      ),
      0,
      1,
    );
    mix(out, env(biquad(noise(0.06, 3307), 'bandpass', 900, 0.8), 0.001, 0.012), 0, 0.5);
    return out;
  };
  const hiss = (seconds, from, to, seed, attack, decay) =>
    env(
      biquad(noise(seconds, seed), 'bandpass', (t) => from + ((to - from) * t) / seconds, 1.1),
      attack,
      decay,
    );
  return {
    grab: () => finish(feet(buffer(0.1), 3, 0, 0.04, 3311), 0.3),
    bring: () => finish(mix(tine(1318.5, 0.3, 0.07), feet(buffer(0.1), 2, 0, 0.03, 3317)), 0.32),
    scent: () => {
      const out = buffer(0.5);
      mix(out, hiss(0.4, 1400, 3600, 3323, 0.09, 0.09), 0, 0.5);
      mix(out, tine(659.25, 0.45, 0.12), 0.05, 0.5);
      mix(out, tine(987.77, 0.36, 0.14), 0.13, 0.5);
      return finish(reverb(out, { wet: 0.2, tail: 0.3 }), 0.4);
    },
    lift: () => {
      const out = buffer(0.6);
      feet(out, 16, 0, 0.3, 3329, 0.35);
      mix(out, drum(130), 0.02, 0.8);
      mix(out, drum(174), 0.16, 0.9);
      return finish(out, 0.5);
    },
    haul: () => {
      const notes = [
        [0, 0],
        [4, 0.08],
        [7, 0.16],
        [12, 0.26, 1.1],
      ];
      return finish(mix(tune(523.25, notes, 1.1), drum(130), 0, 0.5), 0.55);
    },
    trophy: () => {
      const notes = [
        [0, 0],
        [7, 0.13],
        [4, 0.26],
        [12, 0.39],
        [16, 0.52],
        [12, 0.65, 0.8],
        [19, 0.78, 1.1],
        [24, 1.04, 1.1],
      ];
      const out = tune(392, notes, 2.4, 0.3);
      for (const [freq, at] of [
        [98, 0],
        [147, 0.26],
        [98, 0.52],
        [147, 0.65],
        [98, 0.78],
        [196, 1.04],
      ])
        mix(out, drum(freq), at, 0.7);
      return finish(out, 0.75, 0.4);
    },
    no: () => {
      const out = buffer(0.3);
      mix(out, knock(210, { q: 4, decay: 0.04, seed: 3359 }), 0, 1);
      mix(out, knock(165, { q: 4, decay: 0.05, seed: 3361 }), 0.09, 1);
      return finish(out, 0.4);
    },
    alarm: () => {
      const out = buffer(0.7);
      for (const [semi, at] of [
        [0, 0],
        [5, 0.07],
        [0, 0.14],
        [5, 0.21],
      ])
        mix(out, tine(880 * 2 ** (semi / 12), 0.3, 0.07), at, 0.9);
      return finish(feet(out, 34, 0.05, 0.6, 3391, 0.35), 0.5);
    },
    honey: () => {
      const out = buffer(0.7);
      const drop = (t) => 330 + 520 * Math.min(1, t / 0.07) ** 2;
      mix(out, env(osc(0.3, drop), 0.004, 0.06), 0, 0.9);
      mix(out, tine(1046.5, 0.6, 0.2), 0.09, 0.45);
      return finish(reverb(out, { wet: 0.24, tail: 0.5 }), 0.42);
    },
    sweet: () => {
      const notes = [0, 2, 4, 7, 9, 12, 14, 16, 19].map((semi, i) => [semi, i * 0.055]);
      return finish(tune(587.33, [...notes, [24, 0.52, 1.2]], 1.5, 0.3), 0.6, 0.3);
    },
    // The queen drums on the floor, and they all come running.
    rally: () => {
      const out = buffer(1);
      for (const [freq, at, gain] of [
        [130, 0, 1],
        [130, 0.13, 0.7],
        [174, 0.26, 1],
        [220, 0.39, 1.1],
      ])
        mix(out, drum(freq), at, gain);
      mix(out, tine(523.25, 0.6, 0.2), 0.39, 0.4);
      mix(out, tine(783.99, 0.6, 0.2), 0.39, 0.4);
      return finish(feet(out, 40, 0.3, 0.95, 3407, 0.28), 0.65);
    },
    bite: () => {
      const out = buffer(0.16);
      mix(out, knock(1500, { q: 2.5, decay: 0.01, click: 0.9, seed: 3413, seconds: 0.08 }), 0, 1);
      mix(
        out,
        knock(980, { q: 3, decay: 0.014, click: 0.6, seed: 3433, seconds: 0.1 }),
        0.035,
        0.8,
      );
      return finish(out, 0.4);
    },
    beaten: () => {
      const notes = [
        [-5, 0],
        [0, 0.1],
        [7, 0.2, 1.1],
      ];
      const out = tune(440, notes, 1, 0.24);
      mix(out, hiss(0.3, 2200, 500, 3449, 0.005, 0.07), 0, 0.5);
      return finish(mix(out, drum(110), 0.2, 0.7), 0.6);
    },
  };
}

/** Bãi Giữ Xe: small engines, bells and horns in a paved lot, and helmets set down on a counter. */
function parking() {
  const yard = (out, wet = 0.12, tail = 0.4) => reverb(out, { wet, size: 0.8, tail });
  /** An engine turning over: a pulse per firing, its rate following `rate(t)`, through a pipe. */
  const engine = (seconds, rate, pipe, seed, rough = 0.5) => {
    const r = random(seed);
    const out = buffer(seconds);
    let phase = 1;
    let gain = 1;
    let since = 0;
    for (let i = 0; i < out.length; i++) {
      phase += rate(i / RATE) / RATE;
      if (phase >= 1) {
        phase -= 1;
        gain = 1 - Math.abs(r()) * rough;
        since = 0;
      }
      const t = since++ / RATE;
      out[i] = gain * (Math.exp(-t * 420) * 1.1 + r() * 0.35 * Math.exp(-t * 160));
    }
    const low = biquad(out, 'bandpass', pipe, 1.1);
    const high = biquad(out, 'bandpass', pipe * 3.4, 1.4);
    return drive(mix(low, high, 0, 0.55), 1.6);
  };
  /** Rises, holds and falls away: a vehicle setting off and leaving the ear. */
  const swell = (out, up, down) => {
    const end = out.length / RATE;
    return out.map((x, i) => {
      const t = i / RATE;
      return x * Math.min(1, t / up) * Math.min(1, ((end - t) / down) ** 1.5);
    });
  };
  const thump = (seconds, from, to, decay, seed, bright) =>
    mix(
      env(
        osc(seconds, (t) => to + (from - to) * Math.exp(-t * 40)),
        0.001,
        decay,
      ),
      env(biquad(noise(seconds, seed), 'lowpass', bright), 0.001, decay * 0.7),
      0,
      0.8,
    );
  /** A bicycle bell struck once: two close, high partials beating. */
  const ding = (freq, seconds, decay) => {
    const out = buffer(seconds);
    for (const [ratio, gain] of [
      [1, 1],
      [1.006, 0.8],
      [2.71, 0.4],
      [5.1, 0.14],
    ])
      mix(out, env(osc(seconds, freq * ratio), 0.001, decay / ratio ** 0.6), 0, gain);
    return mix(out, env(biquad(noise(0.02, 1710), 'highpass', 4000), 0.0005, 0.003), 0, 0.5);
  };
  /** A small electric horn: two reeds a third apart. */
  const toot = (seconds, freq) => {
    const out = mix(osc(seconds, freq, 'saw'), osc(seconds, freq * 1.26, 'square'), 0, 0.6);
    const reed = biquad(biquad(out, 'bandpass', 1500, 0.7), 'lowpass', 3600);
    return env(reed, 0.006, 0.018, seconds - 0.08);
  };
  const tune = (root, notes, seconds, decay = 0.4) => arpeggio(root, notes, seconds, decay);
  return {
    motor: () =>
      finish(
        yard(
          swell(
            engine(0.62, (t) => 46 + 110 * (1 - Math.exp(-t * 5)), 260, 1701),
            0.03,
            0.4,
          ),
        ),
        0.5,
      ),
    bell: () => {
      const out = buffer(0.9);
      mix(out, ding(2093, 0.8, 0.16), 0, 0.8);
      mix(out, ding(2093, 0.75, 0.2), 0.11, 1);
      return finish(yard(out, 0.16), 0.36);
    },
    pedal: () => {
      const out = buffer(0.6);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          knock(1500 + (i % 3) * 170, { q: 14, decay: 0.012, seed: 1720 + i, seconds: 0.07 }),
          0.01 + i * 0.055 * (1 - i * 0.02),
          0.35 + 0.35 * Math.sin((i / 8) * Math.PI),
        );
      const wheel = biquad(noise(0.55, 1731), 'bandpass', 700, 0.8);
      mix(out, swell(wheel, 0.1, 0.3), 0, 0.22);
      return finish(yard(out), 0.42);
    },
    diesel: () =>
      finish(
        yard(
          swell(
            engine(0.95, (t) => 21 + 26 * (1 - Math.exp(-t * 3)), 130, 1741, 0.7),
            0.03,
            0.55,
          ),
        ),
        0.68,
      ),
    bump: () => {
      const out = buffer(0.35);
      mix(out, thump(0.3, 190, 74, 0.05, 1751, 900), 0, 1);
      mix(out, knock(820, { q: 7, decay: 0.03, seed: 1752 }), 0.004, 0.5);
      return finish(yard(out), 0.6);
    },
    horn: () => {
      const out = buffer(0.4);
      mix(out, toot(0.11, 415), 0, 1);
      mix(out, toot(0.17, 415), 0.15, 1);
      return finish(yard(out, 0.14), 0.34);
    },
    shove: () => {
      const out = buffer(0.6);
      mix(out, thump(0.4, 130, 52, 0.09, 1761, 700), 0, 1);
      const scrape = biquad(noise(0.5, 1762), 'bandpass', (t) => 1500 - t * 1700, 2.4);
      mix(out, swell(scrape, 0.04, 0.4), 0.03, 0.55);
      return finish(yard(out), 0.62);
    },
    park: () => {
      const out = buffer(0.35);
      mix(out, knock(980, { q: 16, decay: 0.03, seed: 1771 }), 0, 0.5);
      mix(out, knock(640, { q: 9, decay: 0.05, seed: 1772 }), 0.07, 1);
      return finish(yard(out), 0.42);
    },
    hand: () =>
      finish(
        yard(
          tune(
            783.99,
            [
              [0, 0],
              [7, 0.07, 1.1],
            ],
            0.7,
            0.2,
          ),
          0.18,
        ),
        0.46,
      ),
    zoom: () => {
      const out = swell(
        engine(0.75, (t) => 95 + 190 * t, 420, 1781, 0.35),
        0.02,
        0.6,
      );
      mix(
        out,
        swell(
          biquad(noise(0.7, 1782), 'bandpass', (t) => 900 + t * 1600, 1),
          0.1,
          0.5,
        ),
        0,
        0.3,
      );
      return finish(yard(out), 0.44);
    },
    unlock: () => {
      const out = buffer(0.75);
      mix(out, knock(2300, { q: 20, decay: 0.03, click: 0.8, seed: 1791 }), 0, 0.8);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          knock(2700 + (i % 4) * 420, { q: 18, decay: 0.018, seed: 1792 + i, seconds: 0.1 }),
          0.1 + i * 0.034,
          0.55 * (1 - i / 12),
        );
      return finish(yard(out, 0.18), 0.46);
    },
    locked: () => {
      const out = buffer(0.35);
      for (const [i, at] of [0, 0.06, 0.11].entries())
        mix(
          out,
          knock(1500 + i * 260, { q: 13, decay: 0.022, seed: 1811 + i, seconds: 0.12 }),
          at,
          0.8,
        );
      mix(out, thump(0.15, 170, 110, 0.03, 1815, 600), 0, 0.6);
      return finish(yard(out), 0.42);
    },
    full: () => {
      const out = buffer(0.5);
      mix(out, biquad(toot(0.13, 294), 'lowpass', 1500), 0, 1);
      mix(out, biquad(toot(0.2, 247), 'lowpass', 1300), 0.17, 1);
      return finish(yard(out), 0.4);
    },
    back: () => {
      const out = buffer(0.35);
      const roll = biquad(noise(0.3, 1821), 'bandpass', (t) => 500 + t * 3200, 1.6);
      mix(out, swell(roll, 0.16, 0.12), 0, 0.8);
      mix(out, knock(880, { q: 8, decay: 0.02, seed: 1822, seconds: 0.1 }), 0.2, 0.5);
      return finish(out, 0.34);
    },
    hint: () => {
      const out = buffer(0.8);
      const whistle = (seconds, from, to) =>
        env(
          mix(
            osc(
              seconds,
              (t) => (from + (to - from) * (t / seconds)) * (1 + 0.018 * Math.sin(t * 230)),
            ),
            biquad(noise(seconds, 1831), 'bandpass', 2500, 5),
            0,
            0.35,
          ),
          0.012,
          0.03,
          seconds - 0.12,
        );
      mix(out, whistle(0.2, 2150, 2300), 0, 0.8);
      mix(out, whistle(0.32, 2200, 2700), 0.21, 1);
      return finish(yard(out, 0.2), 0.32);
    },
    helmet: () => {
      const out = buffer(0.6);
      mix(out, knock(340, { q: 7, decay: 0.05, click: 0.5, seed: 1841 }), 0, 1);
      mix(
        out,
        tune(
          880,
          [
            [0, 0],
            [12, 0.05, 0.6],
          ],
          0.55,
          0.16,
        ),
        0.02,
        0.6,
      );
      return finish(yard(out, 0.18), 0.55);
    },
    win: () => {
      const out = buffer(2);
      mix(
        out,
        tune(
          523.25,
          [
            [0, 0],
            [4, 0.1],
            [7, 0.2],
            [12, 0.3, 1.1],
            [9, 0.48],
            [16, 0.62, 1.2],
          ],
          2,
          0.55,
        ),
      );
      mix(out, ding(2093, 0.7, 0.2), 0.62, 0.3);
      mix(out, ding(2093, 0.7, 0.24), 0.74, 0.35);
      return finish(yard(out, 0.24, 0.9), 0.66);
    },
  };
}

/** Tam Quốc Sát: steel that rings, air that is cut, wood, ropes and a heart. */
function warTable() {
  const room = (out, wet = 0.16, tail = 0.7) => reverb(out, { wet, size: 1.1, tail });
  /** Air cut by a blade: noise whose colour rises and falls. */
  const whoosh = (seconds, low, high, seed, q = 1.1) => {
    const out = biquad(
      noise(seconds, seed),
      'bandpass',
      (t) => low + (high - low) * Math.sin(Math.min(1, t / seconds) * Math.PI) ** 1.5,
      q,
    );
    return out.map((x, i) => x * Math.sin((i / out.length) * Math.PI) ** 1.3);
  };
  /** Steel: partials that beat against each other, over a hard click. */
  const steel = (seconds, pitch, decay, seed) => {
    const out = env(biquad(noise(seconds, seed), 'highpass', 3200), 0.0004, 0.012);
    for (const [ratio, gain] of [
      [1, 0.5],
      [1.013, 0.4],
      [1.71, 0.5],
      [2.36, 0.4],
      [3.19, 0.28],
      [4.27, 0.18],
      [5.41, 0.1],
    ])
      mix(out, env(osc(seconds, pitch * ratio), 0.0006, decay / ratio ** 0.6), 0, gain);
    return out;
  };
  const flick = (seed, freq, seconds = 0.14) =>
    env(biquad(noise(seconds, seed), 'bandpass', freq, 0.9), 0.002, 0.024);
  const thump = (seconds, from, to, decay) =>
    env(
      osc(seconds, (t) => to + (from - to) * Math.exp(-t * 26)),
      0.002,
      decay,
    );
  const slashed = (seed, pitch) => () => {
    const out = mix(buffer(0.6), whoosh(0.16, 900, 5200, seed), 0, 1.2);
    mix(out, env(biquad(noise(0.3, seed + 1), 'lowpass', 1700), 0.001, 0.05), 0.09, 1.5);
    mix(out, thump(0.3, 190 * pitch, 62, 0.08), 0.09, 1.3);
    mix(out, steel(0.4, 1900 * pitch, 0.09, seed + 2), 0.085, 0.22);
    return finish(room(drive(out, 1.6), 0.1), 0.85);
  };
  const clash = (seed, pitch) => () => {
    const out = mix(buffer(1), steel(0.95, 1250 * pitch, 0.24, seed), 0, 0.8);
    mix(out, steel(0.9, 1690 * pitch, 0.17, seed + 1), 0.018, 0.6);
    mix(out, thump(0.2, 240, 90, 0.04), 0, 0.7);
    return finish(room(out, 0.2), 0.7);
  };
  return {
    select: () => finish(flick(301, 2300, 0.08), 0.3),
    tick: () => finish(knock(1500, { decay: 0.02, seed: 302 }), 0.32),
    deal: () => finish(room(flick(303, 2500), 0.06, 0.3), 0.5),
    'deal-2': () => finish(room(flick(304, 2900), 0.06, 0.3), 0.5),
    play: () => {
      const out = mix(buffer(0.3), flick(305, 1700, 0.1), 0, 0.8);
      mix(out, thump(0.2, 210, 95, 0.03), 0.02, 0.9);
      return finish(room(out, 0.08, 0.4), 0.6);
    },
    judge: () => {
      const out = mix(buffer(0.5), flick(306, 1500, 0.12), 0, 0.7);
      mix(out, flick(307, 3300, 0.09), 0.06, 0.6);
      mix(out, knock(820, { decay: 0.05, seed: 308, seconds: 0.3 }), 0.16, 0.8);
      return finish(room(out, 0.2), 0.6);
    },
    good: () =>
      finish(
        room(
          arpeggio(
            659.25,
            [
              [0, 0],
              [7, 0.09],
            ],
            0.9,
            0.3,
          ),
          0.25,
        ),
        0.4,
      ),
    bad: () => {
      const out = mix(buffer(0.7), knock(230, { q: 6, decay: 0.1, seed: 309, seconds: 0.5 }), 0, 1);
      mix(out, knock(172, { q: 6, decay: 0.14, seed: 310, seconds: 0.5 }), 0.14, 1);
      return finish(room(out, 0.2), 0.6);
    },
    swing: () => finish(room(whoosh(0.34, 350, 2600, 311), 0.1), 0.55),
    'swing-2': () => finish(room(whoosh(0.3, 420, 3300, 312), 0.1), 0.55),
    dodge: () => {
      const out = mix(buffer(0.6), whoosh(0.22, 900, 6200, 313, 1.6), 0, 1);
      mix(out, whoosh(0.3, 500, 3100, 314, 1.4), 0.13, 0.7);
      return finish(room(out, 0.12), 0.55);
    },
    hit: slashed(320, 1),
    'hit-2': slashed(325, 0.88),
    'hit-3': slashed(330, 1.1),
    clash: clash(340, 1),
    'clash-2': clash(344, 1.12),
    ward: () => {
      const out = mix(buffer(1.3), steel(1.2, 620, 0.36, 350), 0, 0.9);
      mix(out, boom(0.5, { from: 170, to: 70, body: 0.1, seed: 351, bright: 500 }), 0, 0.7);
      return finish(room(out, 0.24, 1), 0.7);
    },
    seal: () => {
      const out = mix(buffer(1.1), flick(352, 2100, 0.12), 0, 0.6);
      mix(out, whoosh(0.26, 500, 2300, 353), 0.02, 0.7);
      mix(out, bell(392, 0.85, 0.36), 0.22, 0.5);
      mix(out, thump(0.2, 170, 70, 0.06), 0.22, 0.9);
      return finish(room(out, 0.25), 0.65);
    },
    break: () => {
      const out = buffer(0.6);
      const r = random(354);
      for (let i = 0; i < 16; i++)
        mix(out, flick(355 + i, 2000 + Math.abs(r()) * 3800, 0.05), Math.abs(r()) * 0.26, 0.6);
      mix(out, flick(372, 900, 0.16), 0, 0.9);
      return finish(room(out, 0.12), 0.5);
    },
    gourd: () => {
      const out = mix(
        buffer(0.7),
        env(
          osc(0.1, (t) => 420 + t * 5200),
          0.002,
          0.026,
        ),
        0,
        1,
      );
      for (let i = 0; i < 6; i++)
        mix(
          out,
          env(
            osc(0.07, (t) => 520 + i * 60 + t * 3400),
            0.003,
            0.018,
          ),
          0.12 + i * 0.055,
          0.35,
        );
      return finish(room(out, 0.2), 0.5);
    },
    chop: () => {
      const out = mix(buffer(0.6), whoosh(0.15, 400, 2100, 373), 0, 0.7);
      mix(out, knock(260, { q: 5, decay: 0.07, seed: 374, seconds: 0.4 }), 0.12, 1.4);
      mix(out, env(biquad(noise(0.25, 375), 'bandpass', 1300, 0.7), 0.001, 0.05), 0.12, 0.9);
      return finish(room(out, 0.12), 0.75);
    },
    rope: () => {
      const out = mix(buffer(0.6), whoosh(0.3, 260, 1700, 376), 0, 0.8);
      mix(out, env(biquad(noise(0.1, 377), 'highpass', 2200), 0.0006, 0.014), 0.28, 1.1);
      return finish(room(out, 0.1), 0.55);
    },
    equip: () => {
      const out = biquad(noise(0.36, 378), 'bandpass', (t) => 1900 + t * 9000, 5);
      const drawn = out.map((x, i) => x * (i / out.length) ** 0.7);
      const all = mix(buffer(1.2), drawn, 0, 1.4);
      mix(all, steel(0.85, 2350, 0.3, 379), 0.33, 0.42);
      return finish(room(all, 0.22), 0.5);
    },
    skill: () => {
      const out = mix(buffer(1), whoosh(0.42, 240, 1500, 380), 0, 0.9);
      mix(
        out,
        arpeggio(
          440,
          [
            [0, 0],
            [7, 0.05],
            [12, 0.1],
          ],
          0.7,
          0.26,
        ),
        0.16,
        0.35,
      );
      return finish(room(out, 0.25), 0.5);
    },
    omen: () => {
      const out = env(
        osc(1.1, (t) => 146 + Math.sin(t * 34) * 5),
        0.12,
        0.34,
      );
      mix(
        out,
        env(
          osc(1.1, (t) => 207 + Math.sin(t * 29) * 6),
          0.12,
          0.28,
        ),
        0,
        0.6,
      );
      mix(out, whoosh(0.9, 180, 700, 381), 0, 0.7);
      return finish(room(out, 0.35, 1), 0.5);
    },
    heart: () => {
      const out = buffer(1.3);
      for (const [at, gain] of [
        [0, 1],
        [0.17, 0.7],
        [0.64, 1],
        [0.81, 0.7],
      ])
        mix(out, thump(0.3, 120, 52, 0.07), at, gain);
      return finish(drive(out, 2), 0.9);
    },
    arrows: () => {
      const out = buffer(1.5);
      const r = random(382);
      for (let i = 0; i < 26; i++) {
        const at = Math.abs(r()) * 0.75;
        mix(out, whoosh(0.2, 1300, 4200 + Math.abs(r()) * 2600, 383 + i, 2.4), at, 0.5);
        mix(
          out,
          knock(520 + Math.abs(r()) * 420, { decay: 0.025, seed: 420 + i }),
          at + 0.19,
          0.42,
        );
      }
      return finish(room(out, 0.14), 0.65, 0.2);
    },
    stampede: () => {
      const out = buffer(1.7);
      const r = random(460);
      for (let i = 0; i < 15; i++)
        mix(
          out,
          boom(0.4, {
            from: 105 + Math.abs(r()) * 40,
            to: 44,
            body: 0.08,
            seed: 461 + i,
            bright: 420,
          }),
          i * 0.088 + Math.abs(r()) * 0.03,
          0.5 + 0.5 * Math.sin((i / 15) * Math.PI),
        );
      // An elephant's trumpet: a reed that climbs, shakes and breaks.
      const cry = osc(
        0.75,
        (t) => (430 + 520 * Math.min(1, t * 5) - t * 210) * (1 + Math.sin(t * 160) * 0.035),
        'saw',
      );
      mix(out, env(biquad(cry, 'bandpass', 1150, 1.1), 0.05, 0.2, 0.32), 0.18, 0.75);
      return finish(room(out, 0.2), 0.85, 0.3);
    },
  };
}

/** Rào Làng: soft hops on grass, bamboo driven into earth and knocked together. */
function bambooYard() {
  const { refused, win, lose, draw } = boardGame(1, 1);
  const open = { wet: 0.08, size: 0.8, tail: 0.4 };
  /** A hollow bamboo cane struck: a short woody note with a little of its fifth. */
  const cane = (pitch, seed, decay = 0.045) => {
    const out = buffer(0.4);
    mix(out, knock(430 * pitch, { q: 8, decay, click: 0.3, seed, seconds: 0.35 }), 0, 1);
    mix(
      out,
      knock(1130 * pitch, { q: 11, decay: decay * 0.5, click: 0.1, seed: seed + 5 }),
      0,
      0.4,
    );
    return out;
  };
  const thump = (seed, low, weight) => {
    const out = buffer(0.35);
    mix(
      out,
      env(
        osc(0.3, (t) => low * (1 - t * 0.9)),
        0.002,
        0.035 * weight,
      ),
      0,
      0.9,
    );
    mix(out, env(biquad(noise(0.3, seed), 'lowpass', 900), 0.002, 0.03 * weight), 0, 1.1);
    return out;
  };
  const rustle = (seed, seconds) =>
    env(biquad(noise(seconds, seed), 'bandpass', 3100, 0.9), 0.03, seconds * 0.25);
  const spring = (from, to, seconds) =>
    env(
      osc(seconds, (t) => from + (to - from) * (t / seconds), 'tri'),
      0.012,
      seconds * 0.4,
    );
  return {
    hop: () => {
      const out = buffer(0.3);
      mix(out, rustle(901, 0.2), 0, 0.5);
      mix(out, spring(260, 430, 0.16), 0.01, 0.3);
      return finish(out, 0.26);
    },
    jump: () => {
      const out = buffer(0.5);
      mix(out, rustle(903, 0.3), 0, 0.5);
      mix(out, spring(260, 680, 0.3), 0.01, 0.45);
      return finish(out, 0.36);
    },
    land: () => finish(mix(thump(905, 130, 1), rustle(906, 0.2), 0.01, 0.25), 0.55),
    build: () => {
      const out = buffer(0.8);
      mix(out, thump(907, 88, 2), 0, 1.2);
      for (const [i, at] of [0, 0.035, 0.062, 0.1, 0.17].entries())
        mix(out, cane([1, 1.19, 0.89, 1.34, 1.06][i], 908 + i * 9), at, 0.8 * 0.78 ** i);
      return finish(reverb(out, open), 0.85);
    },
    aim: () => finish(cane(1.7, 960, 0.016), 0.2),
    turn: () => {
      const out = buffer(0.5);
      mix(out, cane(1.12, 965), 0, 0.8);
      mix(out, cane(1.5, 970), 0.12, 1);
      return finish(reverb(out, open), 0.42);
    },
    start: () => {
      const out = buffer(1.1);
      for (const [i, at] of [0, 0.2, 0.36, 0.49, 0.59, 0.67].entries())
        mix(out, cane(1 + (i % 2) * 0.33, 975 + i * 7), at, 0.6 + i * 0.08);
      return finish(reverb(out, open), 0.5);
    },
    away: () => {
      const out = buffer(0.7);
      for (const [i, at] of [0, 0.12, 0.23].entries())
        mix(out, thump(990 + i, 130 - i * 12, 0.9), at, 0.9 - i * 0.24);
      return finish(out, 0.4);
    },
    refused,
    win,
    lose,
    draw,
  };
}

/** Xúc Xắc Nói Dối: dice rattling in a clay bowl, the bowl on the table, wood blocks and a low gong. */
function liarsDice() {
  const clay = (seed, pitch = 1) =>
    mix(
      knock(2300 * pitch, { q: 12, decay: 0.022, click: 0.5, seed, seconds: 0.12 }),
      knock(3900 * pitch, { q: 9, decay: 0.012, click: 0.2, seed: seed + 50, seconds: 0.1 }),
      0,
      0.4,
    );
  const thud = (seed, freq = 150) =>
    boom(0.35, { from: freq, to: freq * 0.4, body: 0.06, bright: 1500, seed });
  const block = (freq, seed) => knock(freq, { q: 16, decay: 0.05, click: 0.25, seed });
  const room = (out, wet = 0.12, size = 0.6) => reverb(out, { wet, size, tail: 0.35 });
  const gong = (freq, seconds) => {
    const out = buffer(seconds);
    for (const [ratio, gain, decay] of [
      [1, 1, 0.5],
      [1.48, 0.5, 0.35],
      [2.09, 0.4, 0.25],
      [2.9, 0.22, 0.14],
    ])
      mix(out, env(osc(seconds, freq * ratio), 0.004, decay), 0, gain);
    return out;
  };
  return {
    shake: () => {
      const out = buffer(1.05);
      const r = random(911);
      for (let i = 0; i < 46; i++) {
        const at = 0.12 + (i / 46) * 0.8 + r() * 0.008;
        // Louder each time the bowl turns back.
        const beat = 0.35 + 0.65 * Math.abs(Math.cos(((at - 0.12) / 0.8) * Math.PI * 5));
        mix(out, clay(920 + i, 1 + r() * 0.24), at, beat * (0.5 + 0.3 * Math.abs(r())));
      }
      return finish(room(out, 0.1, 0.4), 0.5);
    },
    slam: () => {
      const out = buffer(0.5);
      mix(out, thud(931), 0, 1);
      mix(out, clay(932, 0.62), 0, 0.7);
      mix(out, clay(933, 1.05), 0.035, 0.3);
      mix(out, clay(934, 0.95), 0.07, 0.18);
      return finish(room(out), 0.62);
    },
    lift: () => {
      const out = buffer(0.5);
      const air = biquad(noise(0.3, 936), 'bandpass', (t) => 700 + t * 3800, 1.1);
      mix(out, env(air, 0.09, 0.07), 0, 0.5);
      mix(out, clay(937, 0.7), 0, 0.5);
      for (const [i, at] of [0.16, 0.21, 0.3].entries()) mix(out, clay(938 + i, 0.95), at, 0.3);
      return finish(room(out), 0.42);
    },
    pick: () => finish(block(1500, 941), 0.26),
    bid: () => {
      const out = buffer(0.4);
      mix(out, block(620, 943), 0, 1);
      mix(out, block(930, 944), 0.075, 0.8);
      return finish(room(out), 0.45);
    },
    turn: () => {
      const out = buffer(0.9);
      mix(out, bell(659.25, 0.9, 0.22), 0, 0.7);
      mix(out, bell(987.77, 0.8, 0.26), 0.1, 0.8);
      return finish(room(out, 0.2), 0.34);
    },
    tick: () => finish(block(1900, 946), 0.3),
    call: () => {
      const out = buffer(1.3);
      mix(out, thud(948, 190), 0, 1);
      mix(out, block(300, 949), 0, 0.6);
      mix(out, gong(196, 1.2), 0.02, 0.55);
      return finish(room(drive(out, 1.5), 0.18, 0.9), 0.75);
    },
    count: () => {
      const out = buffer(0.45);
      mix(out, block(523.25, 951), 0, 1);
      mix(out, bell(1046.5, 0.4, 0.12), 0, 0.35);
      return finish(room(out), 0.46);
    },
    honest: () =>
      finish(
        room(
          arpeggio(
            392,
            [
              [0, 0],
              [7, 0.11, 1.1],
            ],
            1.2,
            0.4,
          ),
          0.22,
        ),
        0.5,
      ),
    liar: () => {
      const out = buffer(1.2);
      const slide = (from, seconds) => osc(seconds, (t) => from * (1 - t * 0.22), 'tri');
      mix(out, env(slide(233, 0.3), 0.012, 0.09), 0, 0.8);
      mix(out, env(slide(196, 0.6), 0.012, 0.2), 0.2, 0.9);
      mix(out, gong(98, 1), 0.2, 0.4);
      return finish(room(biquad(out, 'lowpass', 1800), 0.2), 0.55);
    },
    good: () =>
      finish(
        room(
          arpeggio(
            659.25,
            [
              [0, 0],
              [4, 0.07],
              [7, 0.14],
              [12, 0.21, 1.1],
            ],
            1.2,
            0.32,
          ),
          0.25,
        ),
        0.42,
      ),
    fling: () => {
      const out = buffer(1);
      mix(out, clay(961, 0.8), 0, 0.9);
      const air = biquad(noise(0.45, 962), 'bandpass', (t) => 2600 - t * 3600, 1.6);
      mix(out, env(air, 0.05, 0.12), 0.02, 0.5);
      for (const [i, at] of [0.52, 0.64, 0.71].entries())
        mix(out, clay(963 + i, 0.75), at, 0.3 - i * 0.08);
      return finish(room(out, 0.2, 0.8), 0.46);
    },
    out: () => {
      const out = buffer(1.6);
      mix(out, gong(131, 1.5), 0, 1);
      mix(out, gong(98, 1.3), 0.24, 0.9);
      return finish(room(out, 0.25, 1), 0.5);
    },
    win: () =>
      finish(
        room(
          arpeggio(
            440,
            [
              [0, 0],
              [2, 0.1],
              [5, 0.2],
              [7, 0.3],
              [12, 0.44, 1.3],
              [7, 0.44, 0.6],
            ],
            2.2,
            0.7,
          ),
          0.3,
          1,
        ),
        0.62,
      ),
    lose: () =>
      finish(
        room(
          arpeggio(
            330,
            [
              [0, 0],
              [-2, 0.18],
              [-5, 0.38, 1.1],
            ],
            1.8,
            0.6,
          ),
          0.3,
          1,
        ),
        0.5,
      ),
  };
}

/** 2048 Sơn Mài: lacquered wood sliding on a tray, two tiles clapped together, and a small bronze gong. */
function lacquerTray() {
  const room = (out, wet = 0.1, size = 0.5) => reverb(out, { wet, size, tail: 0.3 });
  const wood = (freq, seed, decay = 0.05) => knock(freq, { q: 10, decay, click: 0.35, seed });
  const slide = (seed, freq) => {
    const out = buffer(0.22);
    const rub = biquad(noise(0.16, seed), 'bandpass', (t) => freq + t * 2600, 1.4);
    mix(out, env(rub, 0.03, 0.035, 0.03), 0, 0.5);
    mix(out, wood(freq * 0.42, seed + 1, 0.03), 0.095, 0.55);
    return finish(room(out), 0.3);
  };
  const merge = (seed, freq) => {
    const out = buffer(0.4);
    mix(out, wood(freq, seed), 0, 1);
    mix(out, wood(freq * 1.52, seed + 1, 0.035), 0.012, 0.6);
    mix(out, boom(0.25, { from: 190, to: 90, body: 0.045, bright: 700, seed }), 0, 0.5);
    return finish(room(out, 0.12), 0.55);
  };
  const gong = (freq, seconds) => {
    const out = buffer(seconds);
    for (const [ratio, gain, decay] of [
      [1, 1, 0.55],
      [1.5, 0.45, 0.4],
      [2.02, 0.4, 0.28],
      [2.74, 0.22, 0.16],
      [4.1, 0.1, 0.07],
    ])
      mix(out, env(osc(seconds, freq * ratio), 0.003, decay), 0, gain);
    return out;
  };
  return {
    slide: () => slide(1201, 1100),
    'slide-2': () => slide(1207, 1240),
    'slide-3': () => slide(1213, 1010),
    merge: () => merge(1221, 640),
    'merge-2': () => merge(1227, 668),
    'merge-3': () => merge(1233, 617),
    gong: () => finish(room(gong(311, 1.6), 0.2, 0.9), 0.42),
    blocked: () => finish(room(wood(210, 1241, 0.04)), 0.34),
    undo: () => {
      const out = buffer(0.3);
      const rub = biquad(noise(0.2, 1243), 'bandpass', (t) => 3400 - t * 9500, 1.4);
      mix(out, env(rub, 0.05, 0.05), 0, 0.5);
      mix(out, wood(420, 1244, 0.03), 0.15, 0.6);
      return finish(room(out), 0.36);
    },
    win: () => {
      const out = buffer(2.8);
      mix(out, gong(196, 2.7), 0, 0.8);
      for (const [i, freq] of [392, 493.88, 587.33, 783.99].entries())
        mix(out, bell(freq, 1.6, 0.4), 0.12 + i * 0.11, 0.45);
      return finish(room(out, 0.25, 1), 0.6);
    },
    stuck: () => {
      const out = buffer(1.2);
      mix(out, wood(330, 1251, 0.07), 0, 0.8);
      mix(out, wood(247, 1252, 0.09), 0.17, 0.9);
      mix(out, gong(147, 1), 0.34, 0.5);
      return finish(room(out, 0.18, 0.8), 0.5);
    },
  };
}

const SOUNDS = {
  'thuoc-bac': apothecary(),
  'son-mai': lacquerTray(),
  'xuc-xac-noi-doi': liarsDice(),
  'rao-lang': bambooYard(),
  'tam-quoc-sat': warTable(),
  caro: notebook(),
  sudoku: morningPaper(),
  'ban-trung': eggs(),
  'banh-mi': sandwiches(),
  'vua-lua': riceFarm(),
  'cup-dien': powerLines(),
  'gach-bong': tiling(),
  'phao-hoa': fireworks(),
  'dan-kien': ants(),
  'noi-thu': floatingMarket(),
  'do-san-ho': reef(),
  'trau-ve-chuong': buffaloes(),
  'tim-cun': boxYard(),
  'dao-xuyen-dao': digging(),
  'vot-rac': seaSweep(),
  'bai-giu-xe': parking(),
  'mua-roi-bong': puppetNight(),
  'mat-chuoc': mahjong(),
  'ca-ngua': horses(),
  'tien-len': lacquerTable(),
  'dat-bom': stoneYard(),
  'co-vua': (({ move, other, ...rest }) => ({ ...rest, ...staunton() }))(boardGame(1, 1)),
  'bai-cao': { ...cardTable(), ...threeCards() },
  'trung-thu': pond(),
  'bom-nguyen-to': garden(),
  'mau-binh': (({ chip, pay, tay, ...rest }) => ({ ...rest, ...thirteen(rest.tick) }))(cardTable()),
  'thuong-hoi-ngoc': jeweller(),
  'co-dam': draughts(),
  'o-an-quan': (({ refused }) => ({ refused }))(boardGame(1, 1)),
  'co-tuong': (({ castle, promote, move, other, ...rest }) => ({ ...rest, ...discs() }))(
    boardGame(0.8, 1.5),
  ),
  'hai-chien': {
    fire: () =>
      finish(reverb(boom(0.9, { from: 150, to: 45, body: 0.22 }), { wet: 0.3, size: 1.3 })),
    whistle: () =>
      finish(
        env(
          mix(
            osc(0.75, (t) => 1500 - t * 1300),
            biquad(noise(0.75, 21), 'bandpass', (t) => 1500 - t * 1300, 6),
            0,
            0.4,
          ),
          0.25,
          0.6,
          0.3,
        ),
        0.4,
      ),
    splash: () => finish(reverb(splash(1.1), { wet: 0.2 }), 0.7),
    hit: () =>
      finish(
        reverb(boom(1.4, { from: 110, to: 32, body: 0.45, bright: 1400, seed: 7 }), {
          wet: 0.35,
          size: 1.4,
        }),
      ),
    sunk: () => {
      const out = buffer(3.2);
      mix(out, boom(1.6, { from: 90, to: 28, body: 0.6, bright: 1100, seed: 8 }), 0, 1);
      mix(out, boom(1.2, { from: 120, to: 35, body: 0.4, seed: 9 }), 0.45, 0.7);
      mix(out, boom(1.2, { from: 100, to: 30, body: 0.4, seed: 10 }), 0.9, 0.55);
      const groan = env(
        biquad(
          osc(2.2, (t) => 70 - t * 18, 'saw'),
          'lowpass',
          260,
          4,
        ),
        0.4,
        0.8,
        0.6,
      );
      mix(out, groan, 0.9, 0.35);
      mix(out, splash(1.6, 12), 1.6, 0.4);
      return finish(reverb(out, { wet: 0.35, size: 1.5 }));
    },
    radar: () => {
      const out = buffer(1.6);
      for (const [at, gain] of [
        [0, 1],
        [0.38, 0.45],
        [0.76, 0.2],
      ]) {
        mix(out, env(osc(0.5, 1320), 0.004, 0.09), at, gain);
        mix(out, env(osc(0.5, 1980), 0.004, 0.05), at, gain * 0.3);
      }
      return finish(reverb(out, { wet: 0.4, size: 1.1 }), 0.6);
    },
    place: () =>
      finish(
        mix(
          knock(180, { q: 3, decay: 0.06, click: 0.2, seed: 31 }),
          env(biquad(noise(0.3, 32), 'lowpass', 900), 0.01, 0.07),
          0,
          0.5,
        ),
        0.6,
      ),
    rotate: () =>
      finish(
        mix(
          knock(620, { decay: 0.03, seed: 33 }),
          knock(880, { decay: 0.025, seed: 34 }),
          0.06,
          0.7,
        ),
        0.5,
      ),
    // A ship's horn: two low reeds beating against each other.
    horn: () => {
      const out = buffer(1.9);
      for (const [f, gain] of [
        [98, 1],
        [98.7, 0.8],
        [147, 0.55],
        [196.4, 0.3],
      ])
        mix(
          out,
          osc(1.5, (t) => f * (1 - 0.05 * Math.exp(-t * 14)), 'saw'),
          0,
          gain,
        );
      return finish(
        reverb(env(biquad(out, 'lowpass', 620, 1.1), 0.09, 0.22, 0.85), { wet: 0.4, size: 1.6 }),
        0.5,
        0.2,
      );
    },
    // Three planes pass overhead: the engines' pitch falls as they go by.
    flyby: () => {
      const seconds = 2.6;
      const by = (t) => Math.tanh((t - 1.2) * 2.6);
      const out = buffer(seconds);
      for (const [f, gain] of [
        [118, 1],
        [121, 0.8],
        [239, 0.4],
      ])
        mix(
          out,
          osc(seconds, (t) => f * (1 - 0.16 * by(t)), 'saw'),
          0,
          gain,
        );
      mix(out, noise(seconds, 41), 0, 0.5);
      const low = biquad(
        out,
        'lowpass',
        (t) => 500 + 1500 * Math.exp(-(((t - 1.2) * 1.9) ** 2)),
        0.8,
      );
      for (let i = 0; i < low.length; i++) low[i] *= Math.exp(-(((i / RATE - 1.2) * 1.8) ** 2));
      return finish(reverb(low, { wet: 0.2 }), 0.42, 0.2);
    },
    ready: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [7, 0.09],
            ],
            1.0,
            0.35,
          ),
          { wet: 0.25 },
        ),
        0.55,
      ),
    turn: () =>
      finish(
        reverb(
          arpeggio(
            659.25,
            [
              [0, 0],
              [5, 0.12],
            ],
            1.0,
            0.3,
          ),
          { wet: 0.3 },
        ),
        0.45,
      ),
    refused: () => finish(env(biquad(osc(0.25, 110, 'square'), 'lowpass', 700), 0.005, 0.07), 0.4),
    win: () =>
      finish(
        reverb(
          arpeggio(
            392,
            [
              [0, 0],
              [4, 0.14],
              [7, 0.28],
              [12, 0.42, 1.2],
              [16, 0.62, 0.6],
            ],
            2.2,
            0.8,
          ),
          { wet: 0.3 },
        ),
        0.7,
      ),
    lose: () =>
      finish(
        reverb(
          arpeggio(
            330,
            [
              [7, 0],
              [3, 0.2],
              [0, 0.42],
              [-5, 0.7, 1.1],
            ],
            2.2,
            0.8,
          ),
          { wet: 0.35 },
        ),
        0.6,
      ),
  },
};

const wanted = process.argv[2] ? [process.argv[2]] : Object.keys(SOUNDS);
for (const game of wanted) {
  const recipes = SOUNDS[game];
  if (!recipes) throw new Error(`no sounds for "${game}"; use ${Object.keys(SOUNDS).join(', ')}`);
  for (const [name, make] of Object.entries(recipes))
    wav(`games/${game}/assets/${name}.wav`, make());
}
