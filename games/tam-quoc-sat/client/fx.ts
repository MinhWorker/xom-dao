/** Effects that pass: timed shows, particles, shakes and flashes on the canvas above the table. It
 * draws only while there is something to see. */
import type { Kind } from '../server/game/cards.js';
import type { Mark } from './marks.js';
import { Painter, type Rgb } from './painter.js';

export const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where `t` is between two moments, 0 to 1. */
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const out = (t: number) => 1 - (1 - t) ** 3;
export const into = (t: number) => t * t * t;
export const both = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Goes a little too far, then comes back. */
export const spring = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
/** Comes in over the first part, goes out over the last. */
export const fade = (t: number, a = 0.15, b = 0.7) => Math.min(span(t, 0, a), 1 - span(t, b, 1));
export const some = (a: number, b: number) => a + Math.random() * (b - a);
export const oneOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T;

export interface Point {
  x: number;
  y: number;
}
type Draw = (painter: Painter, t: number, ms: number) => void;
interface Show {
  born: number;
  life: number;
  layer: number;
  draw: Draw;
}
interface Bit {
  mark: Mark | Kind;
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  turn: number;
  spin: number;
  size: number;
  grow: number;
  color: Rgb;
  alpha: number;
  add: number;
  sway: number;
}
export interface Burst {
  mark: Mark | Kind | readonly (Mark | Kind)[];
  n: number;
  at: Point;
  /** How far around `at` they start (px). */
  near?: number | Point;
  /** Which way (radians), how wide, and how fast (px/s). */
  way?: number;
  wide?: number;
  speed?: readonly [number, number];
  size?: readonly [number, number];
  life?: readonly [number, number];
  g?: number;
  drag?: number;
  spin?: number;
  grow?: number;
  color?: Rgb | readonly Rgb[];
  alpha?: number;
  add?: number;
  sway?: number;
  /** They start one after another over this long (ms), after a wait. */
  over?: number;
  after?: number;
  turn?: number;
}

const WHITE: Rgb = [1, 1, 1];
const MOST_BITS = 700;

export class Fx {
  readonly painter: Painter;
  low = false;
  /** Called every frame with how far the table is shaken. */
  onShake = (_x: number, _y: number, _turn: number) => {};
  private shows: Show[] = [];
  private bits: Bit[] = [];
  private frame = 0;
  private shakeUntil = 0;
  private shakeFrom = 0;
  private shakePx = 0;
  private paused = false;

  constructor(canvas: HTMLCanvasElement) {
    this.painter = new Painter(canvas);
  }

  /** Draws something for `life` ms, from `after` ms on; a higher layer is nearer. */
  show(life: number, draw: Draw, { after = 0, layer = 1 } = {}) {
    if (!this.painter.ok || document.hidden) return;
    this.shows.push({ born: performance.now() + after, life, layer, draw });
    this.shows.sort((a, b) => a.layer - b.layer);
    this.wake();
  }

  burst(b: Burst) {
    if (!this.painter.ok || document.hidden) return;
    const n = Math.min(MOST_BITS - this.bits.length, Math.ceil(b.n * (this.low ? 0.4 : 1)));
    const now = performance.now() + (b.after ?? 0);
    const near = typeof b.near === 'number' ? { x: b.near, y: b.near } : (b.near ?? { x: 0, y: 0 });
    const marks = [b.mark].flat() as (Mark | Kind)[];
    const colors = (
      b.color === undefined ? [WHITE] : typeof b.color[0] === 'number' ? [b.color] : b.color
    ) as Rgb[];
    for (let i = 0; i < n; i++) {
      const way = (b.way ?? 0) + some(-0.5, 0.5) * (b.wide ?? Math.PI * 2);
      const speed = some(...(b.speed ?? [60, 180]));
      const spot = Math.sqrt(Math.random());
      const round = some(0, Math.PI * 2);
      this.bits.push({
        mark: oneOf(marks),
        born: now + (b.over ? some(0, b.over) : 0),
        life: some(...(b.life ?? [400, 900])),
        x: b.at.x + Math.cos(round) * spot * near.x,
        y: b.at.y + Math.sin(round) * spot * near.y,
        vx: Math.cos(way) * speed,
        vy: Math.sin(way) * speed,
        g: b.g ?? 0,
        drag: b.drag ?? 1.5,
        turn: b.turn ?? some(0, Math.PI * 2),
        spin: some(-1, 1) * (b.spin ?? 0),
        size: some(...(b.size ?? [8, 18])),
        grow: b.grow ?? 0,
        color: oneOf(colors),
        alpha: b.alpha ?? 1,
        add: b.add ?? 0,
        sway: b.sway ?? 0,
      });
    }
    this.wake();
  }

  shake(px: number, ms = 380) {
    if (document.hidden) return;
    this.shakePx = this.low ? px * 0.5 : px;
    this.shakeFrom = performance.now();
    this.shakeUntil = this.shakeFrom + ms;
    this.wake();
  }

  /** The whole window lights up, or darkens, for a moment. */
  flash(color: Rgb, alpha: number, ms: number, add = 1) {
    this.show(
      ms,
      (p, t) =>
        p.sprite('flat', p.width / 2, p.height / 2, p.width, p.height, {
          color,
          alpha: alpha * (1 - t) ** 1.6,
          add,
        }),
      { layer: 8 },
    );
  }

  clear() {
    this.shows = [];
    this.bits = [];
    this.shakeUntil = 0;
    this.wake();
  }

  pause(paused: boolean) {
    this.paused = paused;
    if (paused) this.clear();
  }

  get idle() {
    return !this.shows.length && !this.bits.length;
  }

  wake() {
    if (!this.frame && !this.paused && this.painter.ok)
      this.frame = requestAnimationFrame(() => this.draw());
  }

  private last = 0;
  private draw() {
    this.frame = 0;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { painter } = this;
    painter.begin(Math.min(window.devicePixelRatio || 1, this.low ? 1 : 1.5));
    this.shows = this.shows.filter((s) => now < s.born + s.life);
    for (const s of this.shows)
      if (s.layer < 5 && now >= s.born) s.draw(painter, (now - s.born) / s.life, now - s.born);
    this.drawBits(now, dt);
    for (const s of this.shows)
      if (s.layer >= 5 && now >= s.born) s.draw(painter, (now - s.born) / s.life, now - s.born);
    painter.flush();
    const left = this.shakeUntil - now;
    if (left > 0) {
      const k = this.shakePx * (left / (this.shakeUntil - this.shakeFrom)) ** 1.5;
      const w = now * 0.055;
      this.onShake(Math.sin(w * 1.7) * k, Math.cos(w * 2.3) * k, Math.sin(w * 1.3) * k * 0.0006);
    } else if (this.shakePx) {
      this.shakePx = 0;
      this.onShake(0, 0, 0);
    }
    if (!this.idle || left > 0) this.wake();
  }

  private drawBits(now: number, dt: number) {
    this.bits = this.bits.filter((b) => now < b.born + b.life);
    for (const b of this.bits) {
      if (now < b.born) continue;
      const t = (now - b.born) / b.life;
      const slow = Math.exp(-b.drag * dt);
      b.vx *= slow;
      b.vy = b.vy * slow + b.g * dt;
      b.x += (b.vx + Math.sin(now * 0.003 + b.size * 7) * b.sway) * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      const size = b.size * (1 + b.grow * t);
      this.painter.sprite(b.mark, b.x, b.y, size, size, {
        turn: b.turn,
        color: b.color,
        alpha: b.alpha * Math.min(1, t * 12) * (1 - t ** 3),
        add: b.add,
      });
    }
  }
}
