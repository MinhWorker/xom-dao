// Synthesizes the sound effects of the Games made without recorded sounds, as mono 16-bit WAV:
//   node scripts/sfx.mjs [caro|ca-ngua|hai-chien|co-vay|co-vua|co-tuong|co-dam|bai-cao|mau-binh|mat-chuoc|trung-thu|bom-nguyen-to|dat-bom|tien-len|ban-trung|banh-mi|vua-lua|cup-dien|gach-bong|noi-thu|do-san-ho|phao-hoa|trau-ve-chuong|dan-kien|dao-xuyen-dao]     (no argument: all of them)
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
    soil: () => finish(thud(0.13, 210, 90, 0.026, 1601, 1500), 0.42),
    stone: () =>
      finish(
        mix(
          knock(1250, { q: 7, decay: 0.022, click: 0.7, seed: 1603, seconds: 0.16 }),
          thud(0.12, 260, 130, 0.02, 1604, 1200),
          0,
          0.7,
        ),
        0.4,
      ),
    open: () => {
      const out = buffer(0.34);
      mix(out, thud(0.22, 170, 70, 0.045, 1606, 1100), 0, 1);
      mix(out, pebbles(0.3, 6, 900, 1607), 0.02, 0.5);
      return finish(out, 0.5);
    },
    rubble: () => {
      const out = buffer(0.5);
      mix(out, thud(0.3, 190, 60, 0.06, 1610, 1700), 0, 1);
      mix(out, pebbles(0.45, 13, 1300, 1611), 0.01, 0.75);
      return finish(cave(out, 0.14, 0.3), 0.55);
    },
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
    crit: () => {
      const out = buffer(0.4);
      mix(out, thud(0.3, 320, 55, 0.09, 1618, 2600), 0, 1);
      mix(out, bell(1567.98, 0.35, 0.09), 0, 0.35);
      return finish(drive(out, 1.8), 0.6);
    },
    fuse: () => {
      const hiss = biquad(noise(0.5, 1620), 'bandpass', (t) => 4200 + t * 3000, 1.2);
      const r = random(1621);
      for (let i = 0; i < hiss.length; i++) if (i % 180 === 0 && r() > 0.2) hiss[i] *= 3.5;
      return finish(env(hiss, 0.02, 0.3), 0.3);
    },
    boom: () =>
      finish(cave(boom(1.1, { from: 150, to: 34, body: 0.26, seed: 1624 }), 0.24, 0.9), 0.85),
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
    drum: () => {
      // A bronze drum: a deep skin under a wide, slow ring.
      const out = buffer(1.6);
      mix(
        out,
        env(
          osc(1, (t) => 74 + 40 * Math.exp(-t * 22)),
          0.002,
          0.24,
        ),
        0,
        1.1,
      );
      for (const [f, g, d] of [
        [196, 0.5, 0.5],
        [287, 0.32, 0.42],
        [411, 0.2, 0.3],
        [592, 0.12, 0.2],
      ])
        mix(out, env(osc(1.5, f), 0.003, d), 0, g);
      return finish(cave(out, 0.28, 0.9), 0.66);
    },
    bolt: () => {
      const out = env(
        biquad(noise(0.4, 1632), 'bandpass', (t) => 5200 * Math.exp(-t * 9) + 500, 0.7),
        0.001,
        0.07,
      );
      mix(
        out,
        env(
          osc(0.3, (t) => 1500 * Math.exp(-t * 14) + 90, 'saw'),
          0.001,
          0.05,
        ),
        0,
        0.5,
      );
      return finish(drive(out, 2), 0.46);
    },
    burn: () =>
      finish(
        mix(
          env(
            biquad(noise(0.7, 1635), 'bandpass', (t) => 3800 - t * 3600, 0.7),
            0.01,
            0.17,
          ),
          env(
            osc(0.4, (t) => 190 - t * 200, 'saw'),
            0.005,
            0.08,
          ),
          0,
          0.35,
        ),
        0.6,
      ),
    oil: () => {
      const out = buffer(0.6);
      [420, 520, 660, 840].forEach((f, i) => {
        const glug = env(
          osc(0.14, (t) => f * (1 + t * 4)),
          0.004,
          0.035,
        );
        mix(out, glug, i * 0.075, 0.9);
      });
      return finish(cave(out, 0.18, 0.4), 0.5);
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
    winch: () => {
      const out = buffer(0.95);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          knock(620 + (i % 2) * 140, { q: 6, decay: 0.016, seed: 1650 + i, seconds: 0.1 }),
          0.02 + i * 0.09,
          0.8,
        );
      mix(out, env(biquad(noise(0.9, 1660), 'bandpass', 420, 2), 0.05, 0.4), 0, 0.3);
      return finish(out, 0.36);
    },
    sold: () => {
      const out = buffer(0.95);
      const r = random(1664);
      for (let i = 0; i < 11; i++)
        mix(out, bell(1500 + Math.abs(r()) * 1500, 0.3, 0.07), i * 0.042, 0.5);
      mix(out, bell(1046.5, 0.6, 0.24), 0.46, 1);
      return finish(cave(out, 0.16, 0.4), 0.5);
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
    rig: () => {
      const out = buffer(0.9);
      for (const [at, f] of [
        [0, 330],
        [0.12, 410],
        [0.24, 330],
      ])
        mix(out, knock(f, { q: 12, decay: 0.05, click: 0.6, seed: 1672 + at * 100 }), at, 0.9);
      mix(out, bell(392, 0.6, 0.2), 0.34, 0.9);
      return finish(cave(out, 0.18, 0.4), 0.52);
    },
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
    core: () => {
      const out = thud(0.45, 240, 48, 0.12, 1690, 2200);
      mix(out, bell(311.13, 0.45, 0.16), 0, 0.55);
      return finish(drive(out, 1.6), 0.58);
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
    put: () => {
      const out = buffer(0.32);
      mix(out, bed(0.3, 704), 0, 1);
      mix(out, clack(610, 705), 0, 0.75);
      return finish(reverb(out, { wet: 0.12, size: 0.5, tail: 0.25 }), 0.55);
    },
    back: () => {
      const out = buffer(0.3);
      mix(out, clack(430, 707), 0, 0.9);
      mix(out, clack(520, 708), 0.055, 0.45);
      return finish(out, 0.42);
    },
    turn: () => {
      const out = buffer(0.2);
      mix(
        out,
        scrape(0.18, 710, (t) => 1500 + t * 5200),
        0,
        0.7,
      );
      mix(out, clack(980, 711, 0.1), 0.085, 0.45);
      return finish(out, 0.32);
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
    knock: () => {
      const out = buffer(0.55);
      for (const [at, freq, gain] of [
        [0, 540, 0.8],
        [0.12, 575, 0.9],
        [0.24, 610, 1],
      ]) {
        mix(out, bed(0.25, 720 + freq), at, gain);
        mix(out, clack(freq, 721 + freq), at, gain * 0.6);
      }
      return finish(reverb(out, { wet: 0.14, size: 0.6, tail: 0.3 }), 0.55);
    },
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
  const wash = (seconds, seed, freq, q = 0.8) =>
    env(biquad(noise(seconds, seed), 'bandpass', freq, q), seconds * 0.3, seconds * 0.24);
  const blow = (seconds, freq, at, length, out) => {
    const tone = osc(
      length,
      (t) => freq * (0.86 + 0.14 * Math.min(1, t * 9)) + Math.sin(t * 34) * 1.6,
      'saw',
    );
    const breath = biquad(noise(length, 860), 'bandpass', freq * 4, 2);
    const shaped = env(mix(tone, breath, 0, 0.25), 0.05, 0.16, length * 0.5);
    return mix(
      out,
      drive(
        biquad(shaped, 'lowpass', (t) => 420 + 900 * Math.min(1, t * 7), 1.2),
        1.8,
      ),
      at,
      1,
    );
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
    splash: () => finish(splash(0.42, 826), 0.34),
    horn: () => {
      const out = buffer(1.1);
      blow(1, 174.6, 0, 0.3, out);
      blow(1, 233.1, 0.24, 0.72, out);
      return finish(reverb(out, { wet: 0.24, tail: 0.6 }), 0.55);
    },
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
    leaves: () => {
      const out = buffer(0.34);
      for (const [at, seed] of [
        [0, 831],
        [0.07, 832],
        [0.13, 833],
      ])
        mix(out, env(biquad(noise(0.16, seed), 'bandpass', 3600 + seed, 1.1), 0.012, 0.035), at, 1);
      return finish(out, 0.26);
    },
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
    mix: () => {
      const out = buffer(0.95);
      mix(
        out,
        wash(0.9, 836, (t) => 500 + 1900 * Math.sin(Math.min(1, t / 0.8) * Math.PI), 1.2),
        0,
        1.3,
      );
      for (let i = 0; i < 7; i++)
        mix(
          out,
          knock(620 + ((i * 3) % 7) * 70, { decay: 0.02, seed: 838 + i, seconds: 0.12 }),
          0.12 + i * 0.085,
          0.16,
        );
      return finish(out, 0.42);
    },
    turn: () =>
      finish(
        wash(0.75, 846, (t) => 340 + 1500 * Math.exp(-((t - 0.25) ** 2) * 22), 1),
        0.36,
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
    crack: () => {
      const out = buffer(0.22);
      for (const [at, freq, gain] of [
        [0, 1900, 1],
        [0.018, 2700, 0.6],
        [0.041, 1500, 0.55],
        [0.07, 3300, 0.3],
      ])
        mix(
          out,
          env(biquad(noise(0.08, 900 + freq), 'bandpass', freq, 2.2), 0.0008, 0.012),
          at,
          gain,
        );
      mix(out, drop(210, 330, 0.14, 0.03), 0.01, 0.7);
      return finish(out, 0.34);
    },
    bloom: () => {
      const out = buffer(0.85);
      mix(out, pluck(293.66), 0, 1);
      mix(out, drop(520, 900), 0.005, 0.3);
      return finish(reverb(out, { wet: 0.22, size: 0.8, tail: 0.5 }), 0.42);
    },
    buoy: () => {
      const out = buffer(0.4);
      mix(out, drop(150, 420, 0.22, 0.05), 0, 1);
      mix(out, drop(380, 760, 0.16, 0.03), 0.075, 0.55);
      mix(out, env(biquad(noise(0.2, 921), 'lowpass', 900), 0.004, 0.03), 0, 0.5);
      return finish(reverb(out, { wet: 0.12, size: 0.5, tail: 0.25 }), 0.5);
    },
    lift: () => {
      const out = buffer(0.3);
      mix(out, drop(560, 240, 0.2, 0.045), 0, 1);
      mix(out, drop(420, 820, 0.12, 0.02), 0.08, 0.35);
      return finish(out, 0.38);
    },
    hurt: () => {
      const out = buffer(0.7);
      mix(
        out,
        env(
          osc(0.5, (t) => 62 + 120 * Math.exp(-t * 22)),
          0.002,
          0.13,
        ),
        0,
        1,
      );
      mix(
        out,
        env(
          osc(0.35, (t) => 330 - 260 * t, 'saw'),
          0.004,
          0.07,
        ),
        0.02,
        0.24,
      );
      for (let i = 0; i < 6; i++)
        mix(
          out,
          env(biquad(noise(0.05, 930 + i), 'bandpass', 3400 + i * 420, 4), 0.0006, 0.008),
          i * 0.021,
          0.5,
        );
      return finish(reverb(out, { wet: 0.16, size: 0.7, tail: 0.4 }), 0.62);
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
  /** A throat: a buzz through two formants that open from "m" to "o". */
  const moo = (seconds, low, seed) => {
    const pitch = (t) => {
      const k = t / seconds;
      return (
        low *
        (1 + 0.16 * Math.sin(Math.min(1, k * 1.5) * Math.PI) - 0.12 * k + 0.012 * Math.sin(t * 38))
      );
    };
    const voice = osc(seconds, pitch, 'saw');
    const open = (t) => Math.sin(Math.min(1, (t / seconds) * 1.25) * Math.PI) ** 0.7;
    const out = buffer(seconds);
    mix(
      out,
      biquad(voice, 'lowpass', (t) => 230 + 420 * open(t), 1.6),
      0,
      1,
    );
    mix(
      out,
      biquad(voice, 'bandpass', (t) => 480 + 380 * open(t), 5),
      0,
      0.9,
    );
    mix(out, biquad(noise(seconds, seed), 'bandpass', 700, 1.5), 0, 0.05);
    return env(out, 0.05, seconds * 0.16, seconds * 0.52);
  };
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
    slide: () => finish(slosh(0.5, 901), 0.4),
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
    thud: () => {
      const out = buffer(0.35);
      mix(out, boom(0.3, { from: 150, to: 60, body: 0.06, seed: 907, bright: 500 }), 0, 1);
      mix(out, slosh(0.2, 908), 0.02, 0.5);
      return finish(out, 0.62);
    },
    bonk: () => {
      const out = buffer(0.45);
      mix(out, wood(330, 910), 0, 1);
      mix(out, boom(0.2, { from: 170, to: 80, body: 0.04, seed: 911, bright: 400 }), 0, 0.5);
      // It keeps ringing in the head.
      mix(
        out,
        env(
          osc(0.4, (t) => 660 * (1 + 0.03 * Math.sin(t * 90))),
          0.002,
          0.1,
        ),
        0.01,
        0.2,
      );
      return finish(reverb(out, { wet: 0.12, size: 0.5, tail: 0.25 }), 0.65);
    },
    moo: () => finish(reverb(moo(0.62, 138, 913), { wet: 0.1, size: 0.7, tail: 0.3 }), 0.5),
    calf: () => finish(reverb(moo(0.42, 262, 915), { wet: 0.1, size: 0.6, tail: 0.25 }), 0.42),
    quack: () => {
      const voice = osc(0.15, (t) => 330 - t * 620, 'saw');
      const out = buffer(0.17);
      mix(out, biquad(voice, 'bandpass', 1150, 3), 0, 1);
      mix(out, biquad(voice, 'bandpass', 2300, 4), 0, 0.6);
      return finish(env(out, 0.008, 0.03, 0.07), 0.4);
    },
    splash: () => {
      const out = buffer(0.9);
      mix(out, splash(0.8, 917), 0, 1);
      mix(out, slosh(0.4, 918), 0.03, 0.8);
      return finish(reverb(out, { wet: 0.12, size: 0.6, tail: 0.3 }), 0.55);
    },
    munch: () => {
      const out = buffer(0.95);
      for (const [n, at] of [0, 0.22, 0.44, 0.66].entries())
        mix(
          out,
          env(
            biquad(noise(0.16, 920 + n), 'bandpass', (t) => 2600 - t * 9000, 1.1),
            0.012,
            0.035,
          ),
          at,
          1 - n * 0.16,
        );
      return finish(out, 0.4);
    },
    stuck: () => {
      const out = buffer(0.3);
      mix(out, moo(0.26, 96, 925), 0, 1);
      return finish(biquad(out, 'lowpass', 700), 0.45);
    },
    bell: () => finish(reverb(lowing(620, 927), { wet: 0.16, size: 0.5, tail: 0.3 }), 0.55),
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

/** A stone set down on a wooden board: a hard click and a short hollow knock under it. */
function stoneClack(seed, pitch = 1) {
  const click = env(biquad(noise(0.3, seed), 'highpass', 2500), 0.0003, 0.006);
  const knockBody = knock(420 * pitch, {
    q: 6,
    decay: 0.07,
    click: 0.1,
    seed: seed + 5,
    seconds: 0.3,
  });
  const ring = env(osc(0.3, 2350 * pitch), 0.0005, 0.02);
  return mix(mix(mix(buffer(0.3), click, 0, 1.2), knockBody, 0, 1), ring, 0, 0.12);
}

/** Stones gathered from the board: a few small clicks close together. */
function rattle(count, seed) {
  const r = random(seed);
  const out = buffer(0.25 + count * 0.04);
  for (let i = 0; i < count; i++) {
    const at = 0.02 + Math.abs(r()) * (0.06 + count * 0.025);
    mix(
      out,
      env(biquad(noise(0.06, seed + i), 'bandpass', 3000 + Math.abs(r()) * 3000, 3), 0.0005, 0.01),
      at,
      0.7,
    );
  }
  return out;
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

/** Slate and shell on a thick kaya board: the board rings under a stone, and stones click in a lid. */
function goStones() {
  /** A stone snapped down: a hard bright click, then the hollow of the board. */
  const snap = (seed, pitch, weight = 1) => {
    const out = buffer(0.5);
    mix(out, stoneClack(seed, pitch), 0, 1);
    mix(out, env(osc(0.45, 178 * pitch), 0.001, 0.075 * weight), 0.001, 0.5 * weight);
    mix(out, env(osc(0.45, 391 * pitch), 0.0008, 0.045), 0.001, 0.22);
    return out;
  };
  /** A stone dropped among others in wood. */
  const drop = (seed, pitch) => {
    const out = buffer(0.2);
    mix(out, env(osc(0.2, 3150 * pitch), 0.0004, 0.016), 0, 0.5);
    mix(out, knock(980 * pitch, { q: 5, decay: 0.03, click: 0.25, seed }), 0, 0.8);
    return out;
  };
  const drops = (count, gap, seed) => {
    const r = random(seed);
    const out = buffer(0.4 + count * gap);
    for (let i = 0; i < count; i++)
      mix(out, drop(seed + i, 1 + r() * 0.14), i * gap + Math.abs(r()) * gap * 0.4, 0.95 ** i);
    return out;
  };
  const room = { wet: 0.13, size: 0.65 };
  return {
    place: () => finish(reverb(snap(1, 1, 1.1), room), 0.82),
    other: () => finish(reverb(snap(2, 0.9), room), 0.72),
    capture: () => {
      const out = buffer(0.5);
      const air = biquad(noise(0.4, 61), 'bandpass', (t) => 900 + t * 3200, 1);
      mix(out, env(air, 0.1, 0.08), 0, 0.5);
      mix(out, rattle(2, 62), 0, 0.5);
      return finish(out, 0.3);
    },
    lid: () => finish(reverb(drops(2, 0.045, 63), room), 0.5),
    'lid-many': () => finish(reverb(drops(9, 0.062, 64), room), 0.58),
    setup: () => {
      const out = buffer(2);
      mix(
        out,
        arpeggio(
          587.33,
          [
            [0, 0],
            [7, 0.16],
            [12, 0.34],
          ],
          1.5,
          0.5,
        ),
        0,
        1,
      );
      return finish(reverb(out, { wet: 0.34, size: 1 }), 0.34);
    },
    // The count goes over 37 diagonals, 62 ms apart (`sweepAt` in the client's `present.ts`).
    sweep: () => {
      const out = buffer(2.7);
      for (let i = 0; i < 37; i++) {
        const swell = 0.45 + 0.55 * Math.sin((Math.PI * (i + 1)) / 38);
        mix(out, drop(90 + i, 0.8 + i * 0.011), i * 0.062, swell * (i % 2 ? 0.6 : 1));
      }
      return finish(reverb(out, room), 0.42);
    },
    komi: () =>
      finish(
        reverb(
          arpeggio(
            880,
            [
              [0, 0],
              [5, 0.07],
            ],
            0.7,
            0.2,
          ),
          { wet: 0.25 },
        ),
        0.32,
      ),
    clatter: () => {
      const out = buffer(0.8);
      mix(out, snap(66, 0.94), 0, 1);
      mix(out, snap(67, 1.08), 0.11, 0.8);
      mix(out, drops(3, 0.05, 68), 0.17, 0.4);
      return finish(reverb(out, room), 0.7);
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
  const shell = (seed) => {
    const out = buffer(0.3);
    for (const [t, f, g] of [
      [0, 2900, 1],
      [0.014, 3700, 0.7],
      [0.031, 2400, 0.6],
      [0.05, 4300, 0.35],
    ])
      mix(out, knock(f, { q: 3, decay: 0.011, click: 0.9, seed: seed + f, seconds: 0.06 }), t, g);
    mix(
      out,
      env(
        biquad(noise(0.2, seed), 'bandpass', (t) => 900 - t * 2500, 2),
        0.01,
        0.04,
      ),
      0.02,
      0.6,
    );
    return out;
  };
  return {
    fire: () => {
      const out = buffer(0.4);
      mix(out, board(170, 0.3, 401), 0, 1);
      mix(
        out,
        env(
          osc(0.16, (t) => 310 - t * 1100, 'sine'),
          0.002,
          0.05,
        ),
        0,
        0.8,
      );
      mix(
        out,
        env(
          biquad(noise(0.3, 403), 'bandpass', (t) => 700 + t * 4200, 1.3),
          0.01,
          0.07,
        ),
        0.01,
        0.5,
      );
      return finish(out, 0.6);
    },
    bounce: () => finish(board(320, 0.2, 405), 0.3),
    land: () => {
      const out = buffer(0.2);
      mix(out, knock(980, { q: 6, decay: 0.022, click: 0.4, seed: 407, seconds: 0.12 }), 0, 1);
      mix(
        out,
        knock(1460, { q: 8, decay: 0.014, click: 0.2, seed: 408, seconds: 0.08 }),
        0.012,
        0.5,
      );
      return finish(out, 0.36);
    },
    swap: () => {
      const out = buffer(0.24);
      mix(out, knock(700, { q: 5, decay: 0.02, seed: 410, seconds: 0.1 }), 0, 0.8);
      mix(out, knock(940, { q: 5, decay: 0.02, seed: 411, seconds: 0.1 }), 0.07, 1);
      return finish(out, 0.34);
    },
    crack: () => finish(reverb(shell(420), { wet: 0.08, size: 0.5, tail: 0.2 }), 0.55),
    squish: () => {
      const out = buffer(0.3);
      mix(
        out,
        env(
          biquad(noise(0.22, 430), 'bandpass', (t) => 1700 - t * 6000, 2.2),
          0.004,
          0.05,
        ),
        0,
        1,
      );
      mix(
        out,
        env(
          osc(0.14, (t) => 260 + t * 2600),
          0.003,
          0.03,
        ),
        0.005,
        0.6,
      );
      return finish(out, 0.55);
    },
    fall: () => {
      const out = buffer(0.9);
      mix(
        out,
        env(
          osc(0.55, (t) => 760 - t * 820, 'tri'),
          0.02,
          0.2,
        ),
        0,
        0.5,
      );
      for (let i = 0; i < 5; i++)
        mix(
          out,
          knock(620 + ((i * 230) % 500), { q: 6, decay: 0.03, seed: 440 + i }),
          0.42 + i * 0.07,
          0.8,
        );
      return finish(out, 0.45);
    },
    blast: () => {
      const out = buffer(1.1);
      mix(out, boom(0.7, { from: 150, to: 48, body: 0.16, seed: 450, bright: 2200 }), 0, 1);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          env(biquad(noise(0.05, 460 + i), 'highpass', 1800), 0.0005, 0.008),
          0.06 + i * 0.045 + (i % 3) * 0.012,
          0.8 - i * 0.05,
        );
      return finish(drive(reverb(out, { wet: 0.16, size: 0.7, tail: 0.5 }), 1.6), 0.75);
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
    over: () => {
      const out = buffer(1.9);
      mix(
        out,
        env(
          osc(0.8, (t) => 520 - t * 420, 'tri'),
          0.02,
          0.4,
        ),
        0,
        0.5,
      );
      for (let i = 0; i < 16; i++)
        mix(out, shell(500 + i * 7), 0.35 + i * 0.055 + (i % 4) * 0.017, 0.55 - i * 0.02);
      mix(out, board(120, 0.4, 490), 0.42, 0.9);
      return finish(reverb(out, { wet: 0.18, size: 0.8 }), 0.65);
    },
  };
}

/** Mạt chược tiles: hard resin on felt over wood, and the clatter of many. */
function mahjong() {
  const room = { wet: 0.13, size: 0.6 };
  /** One tile against another or the table: a bright click over a short body. */
  const clack = (seed, pitch, weight = 1) => {
    const out = buffer(0.3);
    mix(out, stoneClack(seed, pitch * 0.92), 0, 0.85);
    mix(out, knock(1250 * pitch, { q: 5, decay: 0.022, click: 0.3, seed: seed + 9 }), 0, 0.7);
    mix(out, env(osc(0.25, 205 * pitch), 0.001, 0.035 * weight), 0.001, 0.4 * weight);
    return out;
  };
  const clatter = (count, seconds, seed, swell = () => 1) => {
    const r = random(seed);
    const out = buffer(seconds + 0.3);
    for (let i = 0; i < count; i++) {
      const at = ((i + Math.abs(r()) * 0.9) / count) * seconds;
      mix(
        out,
        clack(seed + i, 1 + r() * 0.24, 0.6),
        at,
        (0.3 + Math.abs(r()) * 0.6) * swell(at / seconds),
      );
    }
    return out;
  };
  const chime = (root, notes, seconds, decay, wet = 0.3) =>
    reverb(arpeggio(root, notes, seconds, decay), { wet });
  return {
    draw: () => {
      const out = buffer(0.25);
      mix(out, env(biquad(noise(0.16, 701), 'bandpass', 2300, 0.8), 0.03, 0.03), 0, 0.35);
      mix(out, clack(702, 1.25, 0.4), 0.05, 0.5);
      return finish(out, 0.35);
    },
    throw: () => finish(reverb(clack(703, 0.95, 1.5), room), 0.8),
    take: () => {
      const out = buffer(0.5);
      for (const [i, at] of [0, 0.055, 0.1].entries())
        mix(out, clack(710 + i, 1 + i * 0.07), at, 0.8);
      return finish(reverb(out, room), 0.65);
    },
    shuffle: () =>
      finish(
        reverb(
          clatter(74, 1.35, 720, (k) => 0.35 + 0.65 * Math.sin(Math.PI * k)),
          room,
        ),
        0.6,
      ),
    deal: () => finish(reverb(clatter(4, 0.06, 820), room), 0.42),
    reveal: () => finish(reverb(clatter(13, 0.34, 830), room), 0.6),
    flower: () =>
      finish(
        chime(
          1046.5,
          [
            [0, 0],
            [4, 0.06],
            [9, 0.12],
          ],
          0.9,
          0.22,
        ),
        0.34,
      ),
    select: () => finish(clack(850, 1.45, 0.3), 0.3),
    call: () => {
      const out = buffer(0.5);
      mix(out, boom(0.35, { from: 210, to: 90, body: 0.07, seed: 851, bright: 900 }), 0, 0.8);
      mix(out, clack(852, 0.8, 1.4), 0, 0.6);
      return finish(reverb(out, room), 0.6);
    },
    ready: () =>
      finish(
        chime(
          880,
          [
            [0, 0],
            [7, 0.08],
          ],
          0.7,
          0.2,
        ),
        0.32,
      ),
    pay: () => finish(reverb(clatter(9, 0.42, 860), room), 0.42),
    drawn: () =>
      finish(
        chime(
          440,
          [
            [0, 0],
            [-3, 0.2],
          ],
          1.3,
          0.4,
        ),
        0.45,
      ),
    tick: () => finish(knock(1500, { decay: 0.022, seed: 870 }), 0.32),
    // A pentatonic run, as on a zither, over a gong.
    win: () => {
      const out = buffer(2.6);
      const run = [0, 2, 4, 7, 9, 12, 14, 16, 19].map((n, i) => [
        n,
        0.08 + i * 0.07,
        i > 7 ? 1 : 0.7,
      ]);
      mix(out, arpeggio(523.25, run, 2.2, 0.5), 0, 1);
      mix(
        out,
        env(
          osc(2.4, (t) => 98 + 5 * Math.exp(-t * 6)),
          0.004,
          0.75,
        ),
        0,
        0.5,
      );
      mix(out, env(osc(2.4, 163), 0.004, 0.5), 0, 0.2);
      return finish(reverb(out, { wet: 0.3, size: 1 }), 0.72);
    },
    lose: () =>
      finish(
        chime(
          392,
          [
            [7, 0],
            [4, 0.17],
            [0, 0.36],
          ],
          1.7,
          0.5,
        ),
        0.5,
      ),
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
  const crackle = (seconds, seed, count) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < count; i++) {
      const at = Math.abs(r()) ** 1.7 * seconds * 0.8;
      const snap = env(biquad(noise(0.03, seed + i), 'highpass', 2200), 0.0003, 0.004);
      mix(out, snap, at, 0.4 + Math.abs(r()) * 0.6);
    }
    return out;
  };
  return {
    turn: () => {
      const out = buffer(0.26);
      mix(out, china(1450, 901), 0, 0.6);
      mix(out, china(980, 903, 0.04), 0.075, 1);
      return finish(reverb(out, { wet: 0.08, size: 0.5, tail: 0.15 }), 0.4);
    },
    gear: () => {
      const out = buffer(0.32);
      for (let i = 0; i < 5; i++) mix(out, china(720 + i * 35, 905 + i, 0.018), i * 0.026, 0.6);
      mix(out, china(560, 911, 0.05), 0.14, 1);
      return finish(reverb(out, { wet: 0.08, size: 0.5, tail: 0.15 }), 0.42);
    },
    stuck: () => {
      const out = buffer(0.3);
      mix(out, knock(310, { q: 6, decay: 0.035, click: 0.5, seed: 913 }), 0, 1);
      mix(out, knock(290, { q: 6, decay: 0.045, click: 0.4, seed: 915 }), 0.085, 0.8);
      return finish(out, 0.42);
    },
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
    dark: () =>
      finish(
        env(
          biquad(
            osc(0.4, (t) => 190 * Math.exp(-t * 4), 'tri'),
            'lowpass',
            700,
          ),
          0.004,
          0.09,
        ),
        0.3,
      ),
    trip: () => {
      const out = buffer(1.1);
      const arc = env(
        mix(biquad(noise(0.35, 921), 'bandpass', 2400, 0.7), mains(0.35, 6), 0, 0.5),
        0.001,
        0.07,
      );
      mix(out, arc, 0, 1);
      mix(out, crackle(0.8, 931, 26), 0.03, 0.55);
      // The breaker drops.
      mix(out, knock(170, { q: 4, decay: 0.07, click: 0.8, seed: 923 }), 0.19, 1.3);
      mix(out, china(640, 925, 0.05), 0.2, 0.5);
      return finish(reverb(out, { wet: 0.16, size: 0.9, tail: 0.5 }), 0.62);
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

/** Vựa Lúa: earth, water, straw and a pestle, with a zither's five notes for good news. */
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
    hoe: () => {
      const out = buffer(0.3);
      mix(out, knock(150, { q: 3, decay: 0.05, click: 0.2, seed: 801 }), 0, 1);
      mix(out, env(biquad(noise(0.25, 803), 'lowpass', 900), 0.002, 0.05), 0.004, 0.9);
      mix(out, env(biquad(noise(0.2, 805), 'bandpass', 2400, 1), 0.01, 0.04), 0.03, 0.18);
      return finish(out, 0.5);
    },
    sow: () => {
      const out = buffer(0.3);
      const r = random(811);
      for (let i = 0; i < 11; i++)
        mix(
          out,
          knock(2300 + r() * 900, { q: 4, decay: 0.006, click: 0.7, seed: 813 + i, seconds: 0.04 }),
          0.01 + i * 0.016 + Math.abs(r()) * 0.01,
          0.4 + Math.abs(r()) * 0.5,
        );
      return finish(out, 0.3);
    },
    water: () => {
      const out = buffer(0.55);
      mix(
        out,
        env(
          biquad(noise(0.5, 821), 'bandpass', (t) => 1500 - t * 1300, 0.8),
          0.03,
          0.12,
        ),
        0,
        0.6,
      );
      for (const [at, f] of [
        [0.03, 520],
        [0.09, 700],
        [0.15, 460],
        [0.23, 820],
      ])
        mix(
          out,
          env(
            osc(0.12, (t) => f * (1 + t * 5)),
            0.002,
            0.028,
          ),
          at,
          0.4,
        );
      return finish(out, 0.4);
    },
    cut: () => {
      const out = buffer(0.26);
      mix(out, rustle(0.16, 3200, 6400, 831, 0.03), 0, 1);
      mix(out, rustle(0.16, 1500, 3600, 833, 0.04), 0.03, 0.6);
      return finish(out, 0.34);
    },
    reap: () => {
      const out = buffer(0.8);
      mix(out, rustle(0.4, 1400, 4200, 841, 0.09), 0, 0.7);
      mix(out, rustle(0.3, 2600, 1200, 843, 0.08), 0.14, 0.45);
      mix(
        out,
        tune(
          587.33,
          [
            [0, 0],
            [7, 0.07],
          ],
          0.65,
          0.16,
        ),
        0.05,
        0.5,
      );
      return finish(out, 0.5);
    },
    pound: () => {
      const out = buffer(0.35);
      mix(out, knock(190, { q: 6, decay: 0.045, click: 0.3, seed: 851 }), 0, 1);
      mix(out, knock(410, { q: 7, decay: 0.03, click: 0.1, seed: 853 }), 0.002, 0.4);
      mix(out, env(biquad(noise(0.2, 855), 'bandpass', 3000, 1), 0.006, 0.03), 0.01, 0.2);
      return finish(out, 0.55);
    },
    made: () =>
      finish(
        tune(
          783.99,
          [
            [0, 0],
            [5, 0.06, 0.7],
          ],
          0.6,
          0.14,
        ),
        0.32,
      ),
    coin: () => {
      const out = buffer(0.5);
      for (const [at, f, g] of [
        [0, 2450, 1],
        [0.045, 3100, 0.8],
        [0.1, 2750, 0.55],
      ])
        mix(out, bell(f, 0.35, 0.07), at, g);
      return finish(out, 0.36);
    },
    deliver: () =>
      finish(
        tune(
          523.25,
          [
            [0, 0],
            [5, 0.09],
            [7, 0.18],
            [12, 0.3],
          ],
          1.3,
        ),
        0.6,
      ),
    order: () => {
      const out = buffer(0.7);
      mix(out, knock(620, { q: 8, decay: 0.035, seed: 861 }), 0, 0.8);
      mix(out, knock(620, { q: 8, decay: 0.035, seed: 863 }), 0.13, 0.7);
      mix(out, tune(659.26, [[0, 0]], 0.5, 0.2), 0.13, 0.35);
      return finish(out, 0.42);
    },
    /** A new branch: leaves that open, then a run of notes upwards. */
    bloom: () => {
      const out = buffer(1.3);
      mix(out, rustle(0.5, 1200, 5200, 875, 0.14), 0, 0.5);
      mix(
        out,
        tune(
          587.33,
          [
            [0, 0.05, 0.8],
            [5, 0.13, 0.8],
            [7, 0.21, 0.9],
            [12, 0.29],
          ],
          1.2,
        ),
        0,
        0.7,
      );
      return finish(out, 0.45);
    },
    buy: () => {
      const out = buffer(0.6);
      mix(out, knock(300, { q: 5, decay: 0.03, seed: 871 }), 0, 0.8);
      mix(
        out,
        tune(
          587.33,
          [
            [0, 0.03],
            [5, 0.1],
          ],
          0.55,
          0.16,
        ),
        0,
        0.6,
      );
      return finish(out, 0.45);
    },
    no: () => {
      const out = buffer(0.25);
      mix(out, knock(230, { q: 6, decay: 0.03, seed: 881 }), 0, 0.8);
      mix(out, knock(190, { q: 6, decay: 0.035, seed: 883 }), 0.08, 0.8);
      return finish(out, 0.3);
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
    season: () =>
      finish(
        tune(
          293.66,
          [
            [0, 0],
            [7, 0.24],
            [9, 0.48],
            [12, 0.76],
            [7, 1.02, 0.6],
          ],
          2.2,
          0.36,
        ),
        0.45,
      ),
    thunder: () => {
      const out = buffer(2);
      mix(
        out,
        env(
          biquad(noise(1.9, 891), 'lowpass', (t) => 420 - t * 170),
          0.02,
          0.5,
        ),
        0,
        1,
      );
      mix(out, env(biquad(noise(1.2, 893), 'lowpass', 160), 0.08, 0.4), 0.35, 0.9);
      return finish(reverb(out, { wet: 0.3, size: 1.4 }), 0.6);
    },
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
  /** Crust breaking: a few dry cracks. */
  const crackle = (seconds, count, seed, freq = 2600) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < count; i++)
      mix(
        out,
        knock(freq + r() * 900, { q: 3, decay: 0.006, click: 0.8, seed: seed + i, seconds: 0.05 }),
        Math.abs(r()) * (seconds - 0.08),
        0.35 + Math.abs(r()) * 0.65,
      );
    return out;
  };
  const clink = (freq, seconds) => {
    const out = buffer(seconds);
    mix(out, bell(freq, seconds, 0.09), 0, 0.6);
    mix(out, bell(freq * 1.51, seconds, 0.06), 0, 0.4);
    return out;
  };
  const horn = (freq, seconds) =>
    env(
      biquad(
        osc(seconds, (t) => freq * (1 + 0.004 * Math.sin(t * 40)), 'saw'),
        'bandpass',
        freq * 2.4,
        1.1,
      ),
      0.015,
      0.06,
      seconds * 0.55,
    );
  return {
    coals: () => {
      const out = crackle(0.32, 9, 1201, 1900);
      mix(out, env(biquad(noise(0.3, 1203), 'highpass', 3200), 0.02, 0.08), 0, 0.3);
      return finish(out, 0.4);
    },
    knife: () => {
      const out = buffer(0.26);
      mix(out, crackle(0.14, 8, 1211, 3000), 0, 0.8);
      mix(out, env(biquad(noise(0.12, 1213), 'bandpass', 1400, 1), 0.01, 0.03), 0, 0.5);
      mix(out, knock(330, { q: 5, decay: 0.03, click: 0.3, seed: 1215 }), 0.09, 0.8);
      return finish(out, 0.45);
    },
    wrap: () => {
      const out = buffer(0.3);
      const paper = (at, from, to, seed, gain) =>
        mix(
          out,
          env(
            biquad(noise(0.14, seed), 'bandpass', (t) => from + (to - from) * t * 7, 0.8),
            0.02,
            0.03,
          ),
          at,
          gain,
        );
      paper(0, 2800, 5200, 1221, 0.8);
      paper(0.08, 4600, 2600, 1223, 0.6);
      return finish(mix(out, crackle(0.2, 6, 1225, 4200), 0, 0.3), 0.36);
    },
    coin: () => {
      const out = buffer(0.42);
      mix(out, clink(2350, 0.3), 0, 0.8);
      mix(out, clink(2960, 0.3), 0.055, 0.9);
      return finish(out, 0.3);
    },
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
    bite: () => {
      const out = buffer(0.5);
      mix(out, crackle(0.12, 14, 1251, 2300), 0, 1);
      mix(out, env(biquad(noise(0.1, 1253), 'lowpass', 1500), 0.004, 0.03), 0, 0.9);
      mix(out, crackle(0.1, 7, 1255, 1500), 0.2, 0.5);
      mix(out, crackle(0.1, 5, 1257, 1300), 0.34, 0.35);
      return finish(out, 0.5);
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
    bell: () => {
      const out = buffer(0.9);
      mix(out, bell(1568, 0.8, 0.22), 0, 0.7);
      mix(out, bell(1568, 0.7, 0.26), 0.14, 0.8);
      return finish(out, 0.36);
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
    horn: () => {
      const out = buffer(0.75);
      for (const at of [0, 0.2]) {
        mix(out, horn(415, 0.16), at, 0.7);
        mix(out, horn(523, 0.16), at, 0.6);
      }
      return finish(out, 0.42);
    },
    rush: () => {
      const out = buffer(1.3);
      for (const [at, f] of [
        [0, 523],
        [0.12, 523],
        [0.24, 659],
        [0.42, 784],
      ])
        mix(out, horn(f, at > 0.4 ? 0.45 : 0.12), at, 0.6);
      for (let i = 0; i < 6; i++)
        mix(out, knock(170, { q: 3, decay: 0.05, click: 0.5, seed: 1261 + i }), i * 0.12, 0.8);
      return finish(reverb(out, { wet: 0.15, size: 0.8 }), 0.55);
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
    stamp: () => {
      const out = buffer(0.5);
      mix(out, boom(0.3, { from: 150, to: 60, body: 0.06, seed: 1271, bright: 700 }), 0, 1);
      mix(out, knock(420, { q: 4, decay: 0.03, click: 0.6, seed: 1273 }), 0.005, 0.6);
      return finish(out, 0.6);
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
  /** A report from a distance: a thump, the crack before it and the echo off the houses. */
  const report = (seconds, { from, to, body, crack, seed, tail = 0.8, wet = 0.3 }) => {
    const out = buffer(seconds);
    mix(out, boom(seconds, { from, to, body, seed, bright: 700 }), 0, 0.8);
    mix(out, env(biquad(noise(0.12, seed + 1), 'highpass', 1400), 0.0006, 0.014), 0, crack);
    return reverb(out, { wet, size: 1.25, tail });
  };
  /** Many small cracks, thinning out. */
  const cracks = (seconds, n, seed) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < n; i++) {
      const at = Math.abs(r()) ** 1.3 * (seconds - 0.05);
      const snap = env(
        biquad(noise(0.03, seed + i), 'bandpass', 2600 + Math.abs(r()) * 4200, 2),
        0.0004,
        0.004,
      );
      mix(out, snap, at, (1 - at / seconds) * (0.4 + Math.abs(r()) * 0.6));
    }
    return out;
  };
  /** Voices of a crowd on a vowel, each a little off the others. */
  const voices = (seconds, pitch, formants, seed, n = 14) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < n; i++) {
      const own = 0.72 + Math.abs(r()) * 1.15;
      const wobble = 4 + Math.abs(r()) * 3;
      const throat = osc(
        seconds,
        (t) => pitch(t) * own * (1 + 0.012 * Math.sin(t * wobble * 6.28)),
        'saw',
      );
      mix(
        out,
        env(throat, 0.05 + Math.abs(r()) * 0.1, seconds * 0.27, seconds * 0.12),
        Math.abs(r()) * 0.09,
        0.3,
      );
    }
    mix(out, env(noise(seconds, seed + 5), 0.08, seconds * 0.25), 0, 0.35);
    const mouth = buffer(seconds);
    for (const [freq, gain] of formants) mix(mouth, biquad(out, 'bandpass', freq, 5), 0, gain);
    return mouth;
  };
  const claps = (seconds, n, seed) => {
    const out = buffer(seconds);
    const r = random(seed);
    for (let i = 0; i < n; i++) {
      const clap = env(
        biquad(noise(0.05, seed + i), 'bandpass', 1000 + Math.abs(r()) * 1300, 1.6),
        0.0008,
        0.011,
      );
      const at = 0.05 + Math.abs(r()) * (seconds - 0.12);
      mix(out, clap, at, 0.5 * (1 - at / seconds));
    }
    return out;
  };
  return {
    launch: () => {
      const out = buffer(0.95);
      mix(out, boom(0.4, { from: 170, to: 55, body: 0.08, seed: 801, bright: 1500 }), 0, 0.9);
      mix(
        out,
        env(
          biquad(noise(0.85, 803), 'bandpass', (t) => 700 + t * 2600, 3),
          0.05,
          0.25,
          0.15,
        ),
        0.03,
        0.9,
      );
      return finish(reverb(out, { wet: 0.18, tail: 0.4 }), 0.5);
    },
    burst: () =>
      finish(
        report(0.5, { from: 190, to: 62, body: 0.09, crack: 0.7, seed: 811, tail: 0.5 }),
        0.55,
      ),
    boom: () =>
      finish(
        report(1.1, { from: 130, to: 34, body: 0.3, crack: 0.9, seed: 821, tail: 1.1, wet: 0.36 }),
        0.85,
      ),
    crackle: () => finish(reverb(cracks(0.75, 46, 831), { wet: 0.15, tail: 0.3 }), 0.4),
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
    dry: () =>
      finish(
        env(
          biquad(noise(0.5, 841), 'bandpass', (t) => 5200 - t * 5000, 1.2),
          0.012,
          0.12,
        ),
        0.3,
      ),
    light: () => {
      const out = buffer(0.42);
      mix(out, env(biquad(noise(0.1, 851), 'bandpass', 3400, 1.5), 0.004, 0.022), 0, 1);
      mix(
        out,
        env(
          biquad(noise(0.4, 852), 'bandpass', (t) => 1500 + t * 2600, 1.6),
          0.05,
          0.09,
        ),
        0.04,
        0.9,
      );
      return finish(out, 0.42);
    },
    cheer: () => {
      const out = voices(
        1.9,
        (t) => 205 + 75 * Math.min(1, t * 3.5) - 28 * t,
        [
          [560, 1],
          [980, 0.75],
          [2500, 0.24],
        ],
        861,
      );
      mix(out, claps(1.9, 90, 871), 0.05, 1.1);
      return finish(reverb(out, { wet: 0.3, tail: 0.6 }), 0.5, 0.3);
    },
    sigh: () =>
      finish(
        reverb(
          voices(
            1.1,
            (t) => 205 - 70 * t,
            [
              [430, 1],
              [760, 0.6],
            ],
            881,
            9,
          ),
          { wet: 0.3, tail: 0.4 },
        ),
        0.3,
        0.3,
      ),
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
    dig: () => {
      const out = buffer(0.4);
      mix(out, hiss(0.2, 1500, 500, 3331, 0.004, 0.05), 0, 0.8);
      mix(out, hiss(0.2, 1200, 400, 3343, 0.004, 0.05), 0.11, 0.7);
      mix(out, drum(150, 0.3), 0.02, 0.5);
      return finish(feet(out, 9, 0.12, 0.34, 3347, 0.25), 0.5);
    },
    no: () => {
      const out = buffer(0.3);
      mix(out, knock(210, { q: 4, decay: 0.04, seed: 3359 }), 0, 1);
      mix(out, knock(165, { q: 4, decay: 0.05, seed: 3361 }), 0.09, 1);
      return finish(out, 0.4);
    },
    // Something big in the air: it swells and drops in pitch while its shadow grows.
    warn: () => {
      const out = buffer(2.4);
      for (const [k, gain] of [
        [1, 1],
        [1.013, 0.8],
        [2.01, 0.3],
      ])
        mix(
          out,
          osc(2.4, (t) => k * (150 - 30 * t), 'tri'),
          0,
          gain,
        );
      mix(
        out,
        biquad(noise(2.4, 3371), 'bandpass', (t) => 700 - 170 * t, 1.4),
        0,
        0.9,
      );
      for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, i / RATE / 1.8) ** 2;
      return finish(biquad(out, 'lowpass', 1200), 0.55, 0.2);
    },
    stomp: () => {
      const out = buffer(0.9);
      mix(out, boom(0.8, { from: 130, to: 42, body: 0.22, seed: 3373, bright: 1100 }), 0, 1);
      mix(out, env(biquad(noise(0.12, 3389), 'bandpass', 1500, 0.7), 0.001, 0.025), 0, 0.8);
      return finish(reverb(out, { wet: 0.14, tail: 0.4 }), 0.8);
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
    foe: () => {
      const out = buffer(1.1);
      for (const [semi, at, gain] of [
        [0, 0, 1],
        [1, 0.17, 0.9],
        [-5, 0.36, 1.1],
      ])
        mix(out, tine(196 * 2 ** (semi / 12), 0.7, 0.2), at, gain);
      mix(out, drum(82), 0.36, 0.9);
      return finish(reverb(out, { wet: 0.26 }), 0.6);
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

const SOUNDS = {
  caro: notebook(),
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
  'dao-xuyen-dao': digging(),
  'mat-chuoc': mahjong(),
  'ca-ngua': horses(),
  'tien-len': lacquerTable(),
  'dat-bom': stoneYard(),
  'co-vua': (({ move, other, ...rest }) => ({ ...rest, ...staunton() }))(boardGame(1, 1)),
  'bai-cao': { ...cardTable(), ...threeCards() },
  'trung-thu': pond(),
  'bom-nguyen-to': garden(),
  'mau-binh': (({ chip, pay, tay, ...rest }) => ({ ...rest, ...thirteen(rest.tick) }))(cardTable()),
  'co-dam': draughts(),
  'co-tuong': (({ castle, promote, move, other, ...rest }) => ({ ...rest, ...discs() }))(
    boardGame(0.8, 1.5),
  ),
  'co-vay': {
    ...goStones(),
    pass: () => finish(env(biquad(noise(0.35, 41), 'bandpass', 700, 1.2), 0.02, 0.08), 0.35),
    mark: () => finish(knock(1500, { decay: 0.02, seed: 42 }), 0.35),
    turn: () => finish(reverb(arpeggio(784, [[0, 0]], 0.9, 0.25), { wet: 0.3 }), 0.3),
    count: () =>
      finish(
        reverb(
          arpeggio(
            523.25,
            [
              [0, 0],
              [7, 0.1],
              [12, 0.2],
            ],
            1.4,
            0.4,
          ),
          { wet: 0.3 },
        ),
        0.5,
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
  },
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
