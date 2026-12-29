/** What flies off for a moment: scraps of paper, rice, smoke, splashes, bursts and cries. */
import { DYE, dot, line, type Pen, polygon, print } from './ink.js';

interface Bit {
  kind: 'scrap' | 'rice' | 'smoke' | 'drop' | 'burst' | 'ring' | 'word';
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
  age: number;
  life: number;
  size: number;
  fill: string;
  say?: string;
  shape?: Path2D;
}

const MOST = 170;
const spread = (n: number) => (Math.random() - 0.5) * n;

export class Fx {
  private bits: Bit[] = [];
  /** On weak machines there are fewer of everything. */
  thin = false;

  get busy() {
    return this.bits.length > 0;
  }
  clear() {
    this.bits = [];
  }

  private add(bit: Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y' | 'life' | 'size'>) {
    if (this.bits.length >= MOST) this.bits.shift();
    this.bits.push({ vx: 0, vy: 0, a: 0, w: 0, age: 0, fill: DYE.shell, ...bit });
  }

  /** A block comes apart over its whole width `w` and height `h`. */
  scraps(
    at: { x: number; y: number; a: number; vx: number; vy: number },
    w: number,
    h: number,
    fills: string[],
  ) {
    const n = Math.min(12, 4 + Math.round(w * h * 7)) * (this.thin ? 0.5 : 1);
    const [c, s] = [Math.cos(at.a), Math.sin(at.a)];
    for (let i = 0; i < n; i++) {
      const [lx, ly] = [spread(w), spread(h)];
      const size = 0.13 + Math.random() * 0.17;
      this.add({
        kind: 'scrap',
        x: at.x + c * lx - s * ly,
        y: at.y + s * lx + c * ly,
        vx: at.vx * 0.3 + spread(6),
        vy: at.vy * 0.3 + 1 + Math.random() * 4,
        a: Math.random() * 6,
        w: spread(16),
        life: 0.7 + Math.random() * 0.5,
        size,
        fill: fills[i % fills.length] as string,
        shape: polygon(
          [-size, spread(size)],
          [spread(size), -size * 0.8],
          [size, spread(size)],
          [spread(size), size * 0.9],
        ),
      });
    }
  }

  puff(x: number, y: number, size: number, n = 5) {
    for (let i = 0; i < n; i++)
      this.add({
        kind: 'smoke',
        x: x + spread(size),
        y: y + spread(size),
        vx: spread(2.4),
        vy: 0.6 + Math.random() * 1.6,
        life: 0.42 + Math.random() * 0.3,
        size: size * (0.5 + Math.random() * 0.5),
      });
  }

  rice(x: number, y: number, n: number) {
    for (let i = 0; i < n * (this.thin ? 0.5 : 1); i++)
      this.add({
        kind: 'rice',
        ...{
          x,
          y,
          vx: spread(7),
          vy: 2.5 + Math.random() * 5,
          a: Math.random() * 6,
          w: spread(14),
        },
        life: 0.8 + Math.random() * 0.4,
        size: 0.09,
        fill: Math.random() < 0.6 ? DYE.shell : DYE.straw,
      });
  }

  gold(x: number, y: number) {
    for (let i = 0; i < 16; i++)
      this.add({
        kind: 'rice',
        ...{ x, y, vx: spread(8), vy: 4 + Math.random() * 5, a: Math.random() * 6, w: spread(14) },
        life: 1 + Math.random() * 0.4,
        size: 0.13,
        fill: DYE.yellow,
      });
  }

  splash(x: number, y: number, size: number) {
    this.add({ kind: 'ring', x, y, life: 0.6, size: size * 2.2, fill: DYE.shell });
    for (let i = 0; i < 9; i++)
      this.add({
        kind: 'drop',
        ...{ x: x + spread(size), y, vx: spread(5), vy: 4 + Math.random() * 5 },
        life: 0.7,
        size: 0.1 + Math.random() * 0.1,
        fill: DYE.sky,
      });
  }

  blast(x: number, y: number, reach: number) {
    this.add({ kind: 'burst', x, y, life: 0.42, size: reach, a: Math.random() });
    this.puff(x, y, reach * 0.42, this.thin ? 5 : 10);
  }

  word(x: number, y: number, say: string, size = 0.85, fill: string = DYE.red) {
    this.add({ kind: 'word', x, y, vy: 1.5, a: spread(0.3), life: 0.95, size, fill, say });
  }

  step(dt: number) {
    for (const bit of this.bits) {
      bit.age += dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.a += bit.w * dt;
      if (bit.kind === 'scrap' || bit.kind === 'rice' || bit.kind === 'drop') bit.vy -= 15 * dt;
      else {
        bit.vx *= 1 - 2.5 * dt;
        bit.vy *= 1 - 2.5 * dt;
      }
    }
    this.bits = this.bits.filter((bit) => bit.age < bit.life);
  }

  /** Draws in metres, y down. */
  draw(pen: Pen) {
    for (const bit of this.bits) {
      const t = bit.age / bit.life;
      pen.save();
      pen.translate(bit.x, -bit.y);
      switch (bit.kind) {
        case 'scrap': {
          pen.rotate(-bit.a);
          const k = t > 0.7 ? (1 - t) / 0.3 : 1;
          pen.scale(k, k);
          print(pen, bit.shape as Path2D, bit.fill, 0.05);
          break;
        }
        case 'rice': {
          pen.rotate(-bit.a);
          const k = t > 0.75 ? (1 - t) / 0.25 : 1;
          dot(pen, 0, 0, bit.size * 1.75 * k, DYE.ink, bit.size * 1.15 * k);
          dot(pen, 0, 0, bit.size * 1.25 * k, bit.fill, bit.size * 0.65 * k);
          break;
        }
        case 'drop':
          dot(pen, 0, 0, bit.size + 0.035, DYE.ink);
          dot(pen, 0, 0, bit.size, bit.fill);
          break;
        case 'smoke': {
          const r = bit.size * (0.6 + t * 0.7);
          const k = 1 - t * t;
          dot(pen, 0, 0, r * k + 0.045, DYE.ink);
          dot(pen, 0, 0, r * k, bit.fill);
          break;
        }
        case 'ring':
          pen.globalAlpha = 1 - t;
          pen.scale(1, 0.3);
          pen.beginPath();
          pen.arc(0, 0, bit.size * (0.3 + t), 0, Math.PI * 2);
          pen.lineWidth = 0.14;
          pen.strokeStyle = bit.fill;
          pen.stroke();
          break;
        case 'burst': {
          pen.rotate(bit.a);
          const grow = 1 - (1 - t) ** 3;
          for (const [k, fill] of [
            [1, DYE.red],
            [0.72, DYE.yellow],
            [0.42, DYE.shell],
          ] as const) {
            const r = bit.size * k * grow;
            const hollow = Math.max(0, (t - 0.45) / 0.55);
            const path = new Path2D();
            for (let i = 0; i < 28; i++) {
              const a = (i * Math.PI) / 14;
              const at = i % 2 ? r * 0.68 : r;
              path.lineTo(Math.cos(a) * at, Math.sin(a) * at);
            }
            path.closePath();
            pen.globalAlpha = 1 - hollow;
            print(pen, path, fill, k === 1 ? 0.1 : 0.05);
          }
          break;
        }
        case 'word': {
          const k = t < 0.15 ? 0.4 + (t / 0.15) * 0.75 : t > 0.8 ? 1.15 * ((1 - t) / 0.2) : 1.15;
          pen.rotate(bit.a);
          pen.scale(k, k);
          pen.font = `${bit.size}px "Alfa Slab One"`;
          pen.textAlign = 'center';
          pen.lineJoin = 'round';
          pen.strokeStyle = DYE.shell;
          pen.lineWidth = 0.24;
          pen.strokeText(bit.say ?? '', 0, 0);
          pen.fillStyle = bit.fill;
          pen.fillText(bit.say ?? '', 0, 0);
          break;
        }
      }
      pen.restore();
    }
  }
}

/** Wind, seen: long thin strokes that run with it. */
export function gusts(
  pen: Pen,
  wind: number,
  clock: number,
  left: number,
  right: number,
  high: number,
) {
  const wide = right - left;
  for (let i = 0; i < 5; i++) {
    const pace = 0.7 + (i % 3) * 0.22;
    const way = (((clock * wind * pace + i * wide * 0.37) % (wide + 8)) + wide + 8) % (wide + 8);
    const [x, y] = [left - 4 + way, -(high * (0.42 + ((i * 0.23) % 0.5)))];
    const long = Math.abs(wind) * 0.5;
    const end = Math.sign(wind);
    line(
      pen,
      `M${x} ${y} h${end * long} c${end * 0.7} 0 ${end * 0.7} -.62 ${end * 0.2} -.55 c${-end * 0.3} .06 ${-end * 0.2} .36 ${end * 0.02} .32`,
      0.05,
      'rgb(36 28 23 / 0.5)',
    );
  }
}
