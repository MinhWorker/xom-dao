/** Dust, smoke, sparks and paper: small particles in one pool, in canvas pixels. */
import { clamp, easeOut } from './motion.js';

type Kind = 'dust' | 'smoke' | 'spark' | 'paper';

interface Bit {
  kind: Kind;
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  colour: string;
  turn: number;
}

const PAPERS = ['#e9b949', '#c8553d', '#f3e3c0', '#3f8f86', '#f0d27a'];
/** Speeds are in steps per second. */
const GRAVITY = { dust: 0, smoke: -0.7, spark: 5.5, paper: 1.5 };

const soft = (bit: Bit) => bit.kind === 'dust' || bit.kind === 'smoke';

export class Particles {
  private bits: Bit[] = [];
  private puff: HTMLCanvasElement | null = null;

  clear() {
    this.bits = [];
  }

  get busy() {
    return this.bits.length > 0;
  }

  /** A ring of dust where a piece lands. */
  dust(x: number, y: number, step: number, now: number, strength = 1) {
    const n = Math.round(7 + 5 * strength);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = (0.5 + Math.random() * 0.5) * strength;
      this.add(
        'dust',
        now,
        420 + Math.random() * 200,
        x + Math.cos(a) * step * 0.3,
        y + Math.sin(a) * step * 0.22,
        Math.cos(a) * v * step,
        Math.sin(a) * v * step * 0.7 - step * 0.12,
        step * (0.1 + Math.random() * 0.1),
        '',
      );
    }
  }

  /** A cannon's smoke, blown toward `dx`, `dy`. */
  smoke(x: number, y: number, dx: number, dy: number, step: number, now: number, n = 12) {
    for (let i = 0; i < n; i++) {
      const v = 0.3 + Math.random() * 1.5;
      const [sx, sy] = [(Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.7];
      this.add(
        'smoke',
        now,
        480 + Math.random() * 420,
        x + sx * step * 0.3,
        y + sy * step * 0.3,
        (dx * v + sx) * step,
        (dy * v + sy) * step,
        step * (0.15 + Math.random() * 0.13),
        '',
      );
    }
  }

  sparks(x: number, y: number, step: number, now: number, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 1.2 + Math.random() * 2.2;
      this.add(
        'spark',
        now,
        360 + Math.random() * 380,
        x,
        y,
        Math.cos(a) * v * step,
        (Math.sin(a) * v * 0.7 - 1.7) * step,
        step * (0.025 + Math.random() * 0.025),
        i % 3 ? '#ffd77a' : '#fff3cf',
      );
    }
  }

  /** Paper falling over a box from its top. */
  papers(x: number, y: number, w: number, step: number, now: number, n = 60) {
    for (let i = 0; i < n; i++)
      this.add(
        'paper',
        now + Math.random() * 700,
        1900 + Math.random() * 900,
        x + Math.random() * w,
        y - Math.random() * step,
        (Math.random() - 0.5) * step,
        (0.6 + Math.random()) * step,
        step * (0.07 + Math.random() * 0.06),
        PAPERS[i % PAPERS.length] as string,
      );
  }

  private add(
    kind: Kind,
    born: number,
    life: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    colour: string,
  ) {
    this.bits.push({ kind, born, life, x, y, vx, vy, size, colour, turn: Math.random() * 6 });
  }

  /** Drops what is over and gives each living bit's place at `now`. */
  *at(
    now: number,
    step: number,
  ): Generator<{ bit: Bit; k: number; x: number; y: number; r: number }> {
    this.bits = this.bits.filter((b) => now < b.born + b.life);
    for (const bit of this.bits) {
      const age = (now - bit.born) / 1000;
      if (age < 0) continue;
      const k = clamp((now - bit.born) / bit.life);
      const t = soft(bit) ? (easeOut(k) * bit.life) / 1000 : age;
      const sway = bit.kind === 'paper' ? Math.sin(age * 3 + bit.turn) * step * 0.25 : 0;
      yield {
        bit,
        k,
        x: bit.x + bit.vx * t + sway,
        y: bit.y + bit.vy * t + (GRAVITY[bit.kind] * step * t * t) / 2,
        r: soft(bit) ? bit.size * (1 + 1.6 * easeOut(k)) : bit.size * 1.5,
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
    if (soft(bit)) {
      ctx.globalAlpha = (bit.kind === 'smoke' ? 0.62 : 0.34) * (1 - k);
      ctx.drawImage(this.cloud(), x - r, y - r, r * 2, r * 2);
    } else if (bit.kind === 'spark') {
      ctx.globalAlpha = 1 - k * k;
      ctx.fillStyle = bit.colour;
      ctx.beginPath();
      ctx.arc(x, y, bit.size * (1 - k * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const a = bit.turn + (now - bit.born) * 0.005;
      ctx.globalAlpha = Math.min(1, (1 - k) * 4);
      ctx.fillStyle = bit.colour;
      ctx.setTransform(
        Math.cos(a),
        Math.sin(a),
        -Math.sin(a) * Math.cos(a * 1.7),
        Math.cos(a) * Math.cos(a * 1.7),
        x,
        y,
      );
      ctx.fillRect(-bit.size, -bit.size * 0.6, bit.size * 2, bit.size * 1.2);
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
    fill.addColorStop(0, 'rgb(236 214 178 / 1)');
    fill.addColorStop(0.5, 'rgb(236 214 178 / 0.5)');
    fill.addColorStop(1, 'rgb(236 214 178 / 0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, 48, 48);
    this.puff = c;
    return c;
  }
}
