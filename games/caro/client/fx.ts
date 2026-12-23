/** Paper confetti for the winner, in canvas pixels. */
import { clamp } from './motion.js';

interface Bit {
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  colour: string;
}

/** In cells per second, per second. */
const FALL = 9;
const DRAG = 1.9;

export class Confetti {
  private bits: Bit[] = [];

  clear() {
    this.bits = [];
  }

  busy(now: number) {
    this.bits = this.bits.filter((b) => now < b.born + b.life);
    return this.bits.length > 0;
  }

  burst(x: number, y: number, unit: number, at: number, n: number, colours: readonly string[]) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const v = (5 + Math.random() * 9) * unit;
      this.bits.push({
        born: at + Math.random() * 60,
        life: 1000 + Math.random() * 700,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: unit * (0.1 + Math.random() * 0.1),
        spin: (Math.random() - 0.5) * 16,
        colour: colours[i % colours.length] as string,
      });
    }
  }

  /** Every bit in the air at `now`: where it is, and how to draw it. */
  *at(now: number, unit: number) {
    for (const bit of this.bits) {
      const t = (now - bit.born) / 1000;
      if (t < 0 || now > bit.born + bit.life) continue;
      const slow = (1 - Math.exp(-DRAG * t)) / DRAG;
      const x = bit.x + bit.vx * slow + Math.sin(t * 7 + bit.spin) * unit * 0.12;
      const y = bit.y + bit.vy * slow + ((FALL * unit) / DRAG) * (t - slow);
      yield {
        x,
        y,
        r: bit.size * 1.5,
        draw: (ctx: CanvasRenderingContext2D) => this.draw(ctx, bit, x, y, t),
      };
    }
  }

  private draw(ctx: CanvasRenderingContext2D, bit: Bit, x: number, y: number, t: number) {
    const flip = Math.cos(t * bit.spin * 1.3 + bit.spin);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bit.spin + t * bit.spin * 0.5);
    ctx.scale(1, Math.max(0.15, Math.abs(flip)));
    ctx.globalAlpha = clamp((bit.life / 1000 - t) * 4);
    ctx.fillStyle = bit.colour;
    ctx.fillRect(-bit.size, -bit.size * 0.7, bit.size * 2, bit.size * 1.4);
    if (flip < 0) {
      ctx.fillStyle = 'rgb(0 0 0 / 0.16)';
      ctx.fillRect(-bit.size, -bit.size * 0.7, bit.size * 2, bit.size * 1.4);
    }
    ctx.restore();
  }
}
