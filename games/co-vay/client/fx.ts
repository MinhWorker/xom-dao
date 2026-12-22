/** Dust, glints and falling leaves: small particles in one pool, in canvas pixels. */
import { clamp, easeOut } from './motion.js';
import { LEAVES } from './sprites.js';

type Kind = 'dust' | 'glint' | 'leaf';

interface Bit {
  kind: Kind;
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
}

/** Speeds are in steps per second. */
const GRAVITY = { dust: 0, glint: 5.5, leaf: 0 };

export class Particles {
  private bits: Bit[] = [];
  private puff: HTMLCanvasElement | null = null;

  constructor(private readonly leaves: HTMLImageElement) {}

  clear() {
    this.bits = [];
  }

  get busy() {
    return this.bits.length > 0;
  }

  /** A ring of dust where a stone lands. */
  dust(x: number, y: number, step: number, now: number, strength = 1) {
    const n = Math.round(6 + 5 * strength);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = (0.7 + Math.random() * 0.6) * strength;
      this.add('dust', now, 380 + Math.random() * 180, {
        x: x + Math.cos(a) * step * 0.4,
        y: y + Math.sin(a) * step * 0.34,
        vx: Math.cos(a) * v * step,
        vy: Math.sin(a) * v * step * 0.8,
        size: step * (0.11 + Math.random() * 0.1),
      });
    }
  }

  glints(x: number, y: number, step: number, now: number, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 1.4 + Math.random() * 2.4;
      this.add('glint', now, 320 + Math.random() * 300, {
        x,
        y,
        vx: Math.cos(a) * v * step,
        vy: (Math.sin(a) * v * 0.8 - 1.5) * step,
        size: step * (0.04 + Math.random() * 0.035),
      });
    }
  }

  /** Maple leaves falling over a box from its top. */
  shed(x: number, y: number, w: number, h: number, step: number, now: number, n = 34) {
    for (let i = 0; i < n; i++) {
      const life = 2300 + Math.random() * 1300;
      this.add('leaf', now + Math.random() * 1100, life, {
        x: x + ((i + Math.random()) / n) * w,
        y: y - step * (1 + Math.random() * 2),
        vx: (0.4 + Math.random() * 0.9) * step,
        vy: ((h * (0.55 + Math.random() * 0.6)) / life) * 1000,
        size: step * (0.6 + Math.random() * 0.5),
      });
    }
  }

  private add(
    kind: Kind,
    born: number,
    life: number,
    at: Omit<Bit, 'kind' | 'born' | 'life' | 'turn'>,
  ) {
    this.bits.push({ kind, born, life, ...at, turn: Math.random() * 6 });
  }

  /** Drops what is over and gives each living bit's place at `now`. */
  *at(
    now: number,
    step: number,
  ): Generator<{ bit: Bit; k: number; x: number; y: number; r: number }> {
    if (!this.bits.length) return;
    this.bits = this.bits.filter((b) => now < b.born + b.life);
    for (const bit of this.bits) {
      const age = (now - bit.born) / 1000;
      if (age < 0) continue;
      const k = clamp((now - bit.born) / bit.life);
      const t = bit.kind === 'dust' ? (easeOut(k) * bit.life) / 1000 : age;
      const sway = bit.kind === 'leaf' ? Math.sin(age * 2.6 + bit.turn) * step * 0.7 : 0;
      yield {
        bit,
        k,
        x: bit.x + bit.vx * t + sway,
        y: bit.y + bit.vy * t + (GRAVITY[bit.kind] * step * t * t) / 2,
        r: bit.kind === 'dust' ? bit.size * (1 + 1.5 * easeOut(k)) : bit.size,
      };
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    bit: Bit,
    k: number,
    x: number,
    y: number,
    r: number,
    now: number,
  ) {
    if (bit.kind === 'dust') {
      ctx.globalAlpha = 0.4 * (1 - k);
      ctx.drawImage(this.cloud(), x - r, y - r, r * 2, r * 2);
    } else if (bit.kind === 'glint') {
      ctx.globalAlpha = 1 - k * k;
      ctx.fillStyle = '#fff4d2';
      ctx.beginPath();
      ctx.arc(x, y, r * (1 - k * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const age = (now - bit.born) / 1000;
      const a = bit.turn + Math.sin(age * 2.6 + bit.turn) * 0.9 + age * 0.5;
      const lean = 0.35 + 0.65 * Math.abs(Math.cos(age * 2.1 + bit.turn * 2));
      const cell = this.leaves.height;
      ctx.globalAlpha = Math.min(1, k * 8, (1 - k) * 4);
      ctx.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a) * lean, Math.cos(a) * lean, x, y);
      ctx.drawImage(
        this.leaves,
        (Math.floor(bit.turn * 10) % LEAVES) * cell,
        0,
        cell,
        cell,
        -r / 1.42,
        -r / 1.42,
        r * 1.41,
        r * 1.41,
      );
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.globalAlpha = 1;
  }

  private cloud() {
    if (this.puff) return this.puff;
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const fill = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    fill.addColorStop(0, 'rgb(255 238 204 / 1)');
    fill.addColorStop(0.5, 'rgb(255 238 204 / 0.5)');
    fill.addColorStop(1, 'rgb(255 238 204 / 0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, 48, 48);
    this.puff = c;
    return c;
  }
}
