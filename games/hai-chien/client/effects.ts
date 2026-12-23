/** What a splash, a blast, smoke and the like are made of. `much` thins them out on low graphics. */
import type { Particles } from './particles.js';

const around = (r = 1) => (Math.random() * 2 - 1) * r;
const some = (low: number, high: number) => low + Math.random() * (high - low);

export class Effects {
  much = 1;

  constructor(private readonly dust: Particles) {}

  private times(n: number, make: (i: number) => void) {
    for (let i = 0; i < Math.round(n * this.much); i++) make(i);
  }

  /** A column of water where a shell falls in the sea; `scale` 1 for a miss. */
  splash(x: number, z: number, scale = 1) {
    this.times(34, () => {
      const up = some(2.5, 7) * scale;
      const wide = (1 - up / (8 * scale)) * 1.5;
      this.dust.add(x + around(0.08), 0.05, z + around(0.08), {
        shape: 'drop',
        color: '#f2fbff',
        to: '#a9dbe6',
        size: some(0.05, 0.12) * scale,
        life: some(0.7, 1.3),
        out: [around(wide), up, around(wide)],
        gravity: 9.5,
      });
    });
    this.times(9, (i) => {
      this.dust.add(x + around(0.1), 0.1 + i * 0.05, z + around(0.1), {
        shape: 'smoke',
        color: '#ffffff',
        size: 0.22 * scale,
        grow: 2.4,
        life: some(0.6, 1.1),
        opacity: 0.75,
        out: [around(0.4), some(0.8, 3.2) * scale, around(0.4)],
        drag: 2.4,
      });
    });
  }

  /** Fire, smoke, sparks and wreckage; `scale` 1 for a hit. */
  blast(x: number, y: number, z: number, scale = 1) {
    this.dust.add(x, y + 0.3, z, {
      shape: 'fire',
      color: '#ffd98a',
      size: 0.8 * scale,
      grow: 1.7,
      life: 0.17,
      opacity: 0.85,
      out: [0, 0, 0],
    });
    this.times(15, () => {
      this.dust.add(x + around(0.14), y + 0.1, z + around(0.14), {
        shape: 'fire',
        color: '#ffb03a',
        to: '#b5200a',
        size: some(0.2, 0.38) * scale,
        grow: 1.5,
        life: some(0.35, 0.75),
        out: [around(1.7) * scale, some(0.6, 3) * scale, around(1.7) * scale],
        drag: 3.2,
      });
    });
    this.times(11, () => {
      this.dust.add(x + around(0.2), y + 0.25, z + around(0.2), {
        shape: 'smoke',
        color: '#4a3f3a',
        to: '#1f2227',
        size: some(0.22, 0.4) * scale,
        grow: 2.6,
        life: some(1.2, 2.3),
        opacity: 0.8,
        out: [around(0.9) + 0.25, some(0.7, 2.1), around(0.9) - 0.15],
        drag: 1.6,
      });
    });
    this.times(16, () => {
      this.dust.add(x, y + 0.15, z, {
        shape: 'drop',
        color: '#ffe08a',
        to: '#ff5a1c',
        size: some(0.03, 0.055),
        life: some(0.5, 1.1),
        out: [around(4.2) * scale, some(2, 6.5), around(4.2) * scale],
        gravity: 9,
        drag: 0.6,
      });
    });
    this.times(8, () => {
      this.dust.add(x, y + 0.15, z, {
        shape: 'scrap',
        color: '#3a3230',
        size: some(0.06, 0.13),
        life: some(0.8, 1.4),
        out: [around(2.6) * scale, some(3, 6), around(2.6) * scale],
        gravity: 9,
      });
    });
  }

  /** The smoke a burning cell gives off in one frame of `dt` seconds. */
  smoke(x: number, y: number, z: number, dt: number, thick = 1) {
    if (this.much < 1 || Math.random() > dt * 3.2 * thick) return;
    this.dust.add(x + around(0.08), y + 0.4, z + around(0.08), {
      shape: 'smoke',
      color: '#3f3a3a',
      to: '#5c6468',
      size: 0.13,
      grow: 3.6,
      life: some(1.8, 2.8),
      opacity: 0.5 * thick,
      out: [0.32 + around(0.1), 0.75, -0.16 + around(0.1)],
    });
  }

  /** The hot thread a shell draws behind it. */
  tracer(x: number, y: number, z: number) {
    this.dust.add(x, y, z, {
      shape: 'fire',
      color: '#ffb84a',
      to: '#d8420f',
      size: 0.17,
      grow: 0.3,
      life: 0.22,
      out: [0, 0, 0],
    });
    this.trail(x, y, z);
  }

  /** The coloured smoke a plane draws behind it. */
  trail(x: number, y: number, z: number, color = '#e8eef0', size = 0.09) {
    this.dust.add(x, y, z, {
      shape: 'smoke',
      color,
      size,
      grow: 2.6,
      life: 0.6,
      opacity: 0.5,
      out: [0, 0.1, 0],
    });
  }

  /** The fog rolls back from a cell. */
  part(x: number, z: number) {
    this.times(3, () => {
      const a = Math.random() * 6.28;
      this.dust.add(x + around(0.3), 0.15, z + around(0.3), {
        shape: 'smoke',
        color: '#dfe9ec',
        size: 0.3,
        grow: 1.8,
        life: some(0.6, 1.1),
        opacity: 0.4,
        out: [Math.cos(a) * 0.9, 0.25, Math.sin(a) * 0.9],
        drag: 1.2,
      });
    });
  }

  /** Spray thrown aside by a moving bow, `power` 0 to 1. */
  wake(x: number, z: number, power: number) {
    if (Math.random() > power * this.much) return;
    this.dust.add(x + around(0.1), 0.03, z + around(0.1), {
      shape: 'smoke',
      color: '#ffffff',
      size: 0.1,
      grow: 2.6,
      life: some(0.4, 0.8),
      opacity: 0.6,
      out: [around(0.5), 0.12, around(0.5)],
      drag: 1.5,
    });
  }

  /** A signal star bursts and its lights sink. */
  star(x: number, y: number, z: number, color: string) {
    this.dust.add(x, y, z, {
      shape: 'fire',
      color: '#ffffff',
      size: 0.7,
      grow: 1.6,
      life: 0.25,
      out: [0, 0, 0],
    });
    this.times(46, (i) => {
      const a = i * 2.399963;
      const v = 1 - (2 * (i + 0.5)) / 46;
      const k = some(3.2, 4.2);
      const flat = Math.sqrt(1 - v * v) * k;
      this.dust.add(x, y, z, {
        shape: 'drop',
        color,
        to: '#fff4d0',
        size: 0.075,
        life: some(1, 1.7),
        out: [Math.cos(a) * flat, v * k + 0.7, Math.sin(a) * flat],
        gravity: 2.4,
        drag: 1.8,
      });
    });
  }
}
