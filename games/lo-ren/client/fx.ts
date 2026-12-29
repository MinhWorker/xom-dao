/** Sparks, embers, steam, chips and numbers over a canvas, and the soft light they share. */
import { css, type Rgb } from './steel.js';

type Shape = 'spark' | 'puff' | 'glow' | 'drop' | 'chip' | 'ring' | 'text' | 'slash';

interface Bit {
  shape: Shape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  /** Seconds lived and to live. */
  age: number;
  life: number;
  fall: number;
  drag: number;
  turn: number;
  spin: number;
  colour: Rgb;
  alpha: number;
  text: string;
}

const SOFT = 64;
const softs = new Map<string, HTMLCanvasElement>();

/** A round light that fades to nothing, `SOFT` px wide. */
function soft(colour: Rgb): HTMLCanvasElement {
  const key = colour.map((c) => Math.round(c / 8)).join();
  const known = softs.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = SOFT;
  canvas.height = SOFT;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const fade = ctx.createRadialGradient(SOFT / 2, SOFT / 2, 0, SOFT / 2, SOFT / 2, SOFT / 2);
  fade.addColorStop(0, css(colour, 1));
  fade.addColorStop(0.25, css(colour, 0.55));
  fade.addColorStop(0.6, css(colour, 0.14));
  fade.addColorStop(1, css(colour, 0));
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, SOFT, SOFT);
  softs.set(key, canvas);
  return canvas;
}

/** Light added over what is there. */
export function shine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colour: Rgb,
  alpha: number,
) {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(soft(colour), x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}

const spread = (n: number) => (Math.random() - 0.5) * 2 * n;

export class Fx {
  low = false;
  private bits: Bit[] = [];

  get busy() {
    return this.bits.length > 0;
  }

  clear() {
    this.bits = [];
  }

  add(bit: Partial<Bit> & Pick<Bit, 'shape' | 'x' | 'y' | 'size' | 'life' | 'colour'>) {
    if (this.bits.length > 420) return;
    this.bits.push({
      vx: 0,
      vy: 0,
      grow: 0,
      age: 0,
      fall: 0,
      drag: 0,
      turn: 0,
      spin: 0,
      alpha: 1,
      text: '',
      ...bit,
    });
  }

  /** Sparks flung from a point, `turn` being the middle of their way (radians). */
  sparks(
    x: number,
    y: number,
    n: number,
    speed: number,
    turn: number,
    wide: number,
    colour: Rgb,
    size = 1.6,
  ) {
    for (let i = this.low ? n / 2 : n; i > 0; i--) {
      const a = turn + spread(wide);
      const v = speed * (0.35 + Math.random() * 0.9);
      this.add({
        shape: 'spark',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: size * (0.6 + Math.random()),
        life: 0.25 + Math.random() * 0.55,
        fall: 900,
        drag: 1.4,
        colour,
      });
    }
  }

  puff(x: number, y: number, n: number, size: number, colour: Rgb, alpha = 0.4, rise = 60) {
    for (let i = this.low ? n / 2 : n; i > 0; i--)
      this.add({
        shape: 'puff',
        x: x + spread(size),
        y: y + spread(size * 0.3),
        vx: spread(26),
        vy: -rise * (0.5 + Math.random()),
        size: size * (0.5 + Math.random() * 0.6),
        grow: size * 1.1,
        life: 0.7 + Math.random() * 0.8,
        drag: 0.8,
        colour,
        alpha,
      });
  }

  embers(x: number, y: number, wide: number, colour: Rgb, rise = 70) {
    this.add({
      shape: 'glow',
      x: x + spread(wide),
      y,
      vx: spread(16),
      vy: -rise * (0.6 + Math.random()),
      size: 2 + Math.random() * 3,
      life: 0.8 + Math.random() * 1.1,
      colour,
    });
  }

  drops(x: number, y: number, n: number, speed: number, colour: Rgb, size = 3) {
    for (let i = this.low ? n / 2 : n; i > 0; i--) {
      const a = -Math.PI / 2 + spread(0.9);
      const v = speed * (0.4 + Math.random() * 0.8);
      this.add({
        shape: 'drop',
        x: x + spread(12),
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: size * (0.5 + Math.random()),
        life: 0.5 + Math.random() * 0.4,
        fall: 900,
        colour,
      });
    }
  }

  chips(x: number, y: number, n: number, speed: number, colour: Rgb, size = 5) {
    for (let i = this.low ? n / 2 : n; i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.8);
      this.add({
        shape: 'chip',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.4,
        size: size * (0.5 + Math.random()),
        life: 0.5 + Math.random() * 0.5,
        fall: 900,
        spin: spread(14),
        colour,
      });
    }
  }

  ring(x: number, y: number, size: number, grow: number, colour: Rgb, life = 0.3) {
    this.add({ shape: 'ring', x, y, size, grow, life, colour });
  }

  text(x: number, y: number, text: string, size: number, colour: Rgb, life = 0.9) {
    this.add({ shape: 'text', x, y, vy: -size * 2.6, drag: 3, size, life, colour, text });
  }

  /** A crescent left in the air by a blow. */
  slash(x: number, y: number, size: number, turn: number, colour: Rgb) {
    this.add({ shape: 'slash', x, y, size, turn, life: 0.24, colour });
  }

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    for (const b of this.bits) {
      b.age += dt;
      const slow = Math.max(0, 1 - b.drag * dt);
      b.vx *= slow;
      b.vy = b.vy * slow + b.fall * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.size += b.grow * dt;
      b.turn += b.spin * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const b of this.bits) {
      const left = 1 - b.age / b.life;
      ctx.save();
      ctx.globalAlpha = b.alpha * left;
      ctx.fillStyle = css(b.colour);
      ctx.strokeStyle = css(b.colour);
      switch (b.shape) {
        case 'spark':
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, left * 1.6);
          ctx.lineWidth = b.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - b.vx * 0.026, b.y - b.vy * 0.026);
          ctx.stroke();
          break;
        case 'glow':
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(soft(b.colour), b.x - b.size * 2, b.y - b.size * 2, b.size * 4, b.size * 4);
          break;
        case 'puff':
          ctx.drawImage(soft(b.colour), b.x - b.size, b.y - b.size, b.size * 2, b.size * 2);
          break;
        case 'drop':
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'chip':
          ctx.translate(b.x, b.y);
          ctx.rotate(b.turn);
          ctx.globalAlpha = Math.min(1, left * 2);
          ctx.beginPath();
          ctx.moveTo(-b.size, b.size * 0.6);
          ctx.lineTo(b.size * 0.2, -b.size);
          ctx.lineTo(b.size, b.size * 0.5);
          ctx.fill();
          break;
        case 'ring':
          ctx.lineWidth = 5 * left + 0.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'slash': {
          const open = Math.min(1, (1 - left) * 2.4);
          ctx.translate(b.x, b.y);
          ctx.rotate(b.turn);
          ctx.beginPath();
          ctx.arc(0, 0, b.size, -1.2, -1.2 + 2.4 * open);
          ctx.arc(-b.size * 0.24, 0, b.size * 0.92, -1.1 + 2.2 * open, -1.1, true);
          ctx.fill();
          break;
        }
        case 'text':
          ctx.globalAlpha = Math.min(1, left * 2.5);
          ctx.font = `700 ${b.size}px Rowdies, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.lineWidth = b.size * 0.26;
          ctx.strokeStyle = '#1d1226';
          ctx.strokeText(b.text, b.x, b.y);
          ctx.fillText(b.text, b.x, b.y);
          break;
      }
      ctx.restore();
    }
  }
}
