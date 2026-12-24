/** What flies: chips of ground, sparks, smoke, rings, bolts and the prices over what was dug. */
import { coins } from './format.js';
import { INK, PAPER } from './looks.js';
import { alpha, type Ctx, oval, poly, stroke } from './paint.js';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
  age: number;
  life: number;
  colour: string;
  kind: 'chip' | 'spark' | 'smoke';
}
interface Ring {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
  colour: string;
  flash: boolean;
}
interface Bolt {
  points: [number, number][];
  age: number;
}
interface Word {
  text: string;
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  colour: string;
}

const MOST = 420;

export class Fx {
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private bolts: Bolt[] = [];
  private words: Word[] = [];
  /** The last sum, which the next ones close by add to. */
  private purse: { word: Word; sum: number } | null = null;
  /** How much of everything flies: less on low graphics. */
  amount = 1;

  clear() {
    this.bits = [];
    this.rings = [];
    this.bolts = [];
    this.words = [];
  }

  chips(x: number, y: number, n: number, colour: string, speed = 1) {
    this.add('chip', x, y, n, colour, speed);
  }
  sparks(x: number, y: number, n: number, colour: string, speed = 1) {
    this.add('spark', x, y, n, colour, speed);
  }
  smoke(x: number, y: number, n: number, colour: string, speed = 1) {
    this.add('smoke', x, y, n, colour, speed);
  }

  private add(kind: Bit['kind'], x: number, y: number, n: number, colour: string, speed: number) {
    const count = Math.round(n * this.amount);
    for (let i = 0; i < count && this.bits.length < MOST; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (kind === 'smoke' ? 0.9 : 3.4) * speed * (0.35 + Math.random() * 0.75);
      this.bits.push({
        kind,
        colour,
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (kind === 'chip' ? 1.6 : 0),
        turn: a,
        spin: (Math.random() - 0.5) * 14,
        size: kind === 'smoke' ? 0.16 + Math.random() * 0.22 : 0.05 + Math.random() * 0.09,
        age: 0,
        life: (kind === 'smoke' ? 0.5 : 0.36) + Math.random() * 0.35,
      });
    }
  }

  ring(x: number, y: number, r: number, colour: string, flash = false) {
    if (this.rings.length < 40)
      this.rings.push({ x, y, r, age: 0, life: flash ? 0.34 : 0.45, colour, flash });
  }

  bolt(x: number, y: number, to: readonly [number, number][]) {
    for (const [tx, ty] of to) {
      const points: [number, number][] = [[x, y]];
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        points.push([
          x + (tx - x) * t + (Math.random() - 0.5) * 0.5,
          y + (ty - y) * t + (Math.random() - 0.5) * 0.5,
        ]);
      }
      points.push([tx, ty]);
      this.bolts.push({ points, age: 0 });
    }
  }

  word(text: string, x: number, y: number, size: number, colour: string, life = 0.9) {
    if (this.words.length > 26) this.words.shift();
    this.words.push({ text, x, y, size, colour, life, age: 0 });
  }

  /** What was just earned; things that break together say one sum. */
  cash(amount: number, x: number, y: number, big: boolean) {
    const last = this.purse;
    if (
      last &&
      last.word.age < 0.2 &&
      Math.abs(last.word.x - x) < 3.5 &&
      Math.abs(last.word.y - y) < 3.5
    ) {
      last.sum += amount;
      last.word.text = `+${coins(last.sum)}`;
      last.word.size = Math.min(0.95, last.word.size + (big ? 0.12 : 0.04));
      if (big) last.word.colour = '#ffe27a';
      return;
    }
    this.word(`+${coins(amount)}`, x, y, big ? 0.62 : 0.48, big ? '#ffe27a' : PAPER);
    const word = this.words.at(-1);
    if (word) this.purse = { word, sum: amount };
  }

  step(dt: number) {
    for (const bit of this.bits) {
      bit.age += dt;
      if (bit.kind === 'chip') bit.vy += 16 * dt;
      else {
        bit.vx *= 1 - 3 * dt;
        bit.vy *= 1 - 3 * dt;
      }
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.turn += bit.spin * dt;
    }
    for (const thing of [this.rings, this.bolts, this.words])
      for (const one of thing) one.age += dt;
    this.bits = this.bits.filter((b) => b.age < b.life);
    this.rings = this.rings.filter((r) => r.age < r.life);
    this.bolts = this.bolts.filter((b) => b.age < 0.22);
    this.words = this.words.filter((w) => w.age < w.life);
  }

  /** The chips and smoke, which the lamp lights. The context is in cells. */
  drawUnder(ctx: Ctx) {
    for (const bit of this.bits) {
      if (bit.kind === 'spark') continue;
      const left = 1 - bit.age / bit.life;
      if (bit.kind === 'smoke') {
        oval(ctx, bit.x, bit.y, bit.size * (1.6 - left * 0.8));
        ctx.fillStyle = alpha(bit.colour, left * 0.6);
        ctx.fill();
        continue;
      }
      const s = bit.size * (0.5 + left * 0.8);
      const [c, n] = [Math.cos(bit.turn) * s, Math.sin(bit.turn) * s];
      poly(ctx, [
        [bit.x + c, bit.y + n],
        [bit.x - n * 0.8, bit.y + c * 0.8],
        [bit.x - c, bit.y - n],
        [bit.x + n * 0.6, bit.y - c * 0.6],
      ]);
      ctx.fillStyle = bit.colour;
      ctx.fill();
      stroke(ctx, INK, 0.025);
    }
  }

  /** Whatever shines by itself, over the dark. */
  drawOver(ctx: Ctx) {
    for (const ring of this.rings) {
      const t = ring.age / ring.life;
      const out = 1 - (1 - t) ** 3;
      if (ring.flash) {
        oval(ctx, ring.x, ring.y, ring.r * (0.5 + out * 0.6));
        ctx.fillStyle = alpha(t < 0.25 ? '#ffffff' : ring.colour, (1 - t) * 0.85);
        ctx.fill();
      }
      oval(ctx, ring.x, ring.y, ring.r * (0.3 + out * 0.95));
      stroke(ctx, alpha(ring.colour, 1 - t), 0.22 * (1 - t) + 0.02);
    }
    for (const bit of this.bits) {
      if (bit.kind !== 'spark') continue;
      const left = 1 - bit.age / bit.life;
      poly(
        ctx,
        [
          [bit.x, bit.y],
          [bit.x - bit.vx * 0.05, bit.y - bit.vy * 0.05],
        ],
        false,
      );
      stroke(ctx, alpha(bit.colour, left), bit.size * left + 0.015);
    }
    for (const { points, age } of this.bolts) {
      poly(ctx, points, false);
      stroke(ctx, alpha('#9fe8ff', 1 - age / 0.22), 0.16);
      stroke(ctx, '#ffffff', 0.06);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const { text, x, y, age, life, size, colour } of this.words) {
      const t = age / life;
      const pop = t < 0.14 ? 0.6 + (t / 0.14) * 0.5 : 1.1 - Math.min(0.1, (t - 0.14) * 0.6);
      ctx.save();
      ctx.translate(x, y - (1 - (1 - t) ** 2) * 0.8);
      ctx.scale(size * pop * 0.05, size * pop * 0.05);
      ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      ctx.font = '800 20px "Big Shoulders"';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = colour;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
}
