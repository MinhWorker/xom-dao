/** Small helpers for painting on a canvas. Colours are `#rrggbb`. */
import { INK } from './looks.js';

export type Ctx = CanvasRenderingContext2D;

export function canvas(width: number, height: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(width));
  el.height = Math.max(1, Math.ceil(height));
  const ctx = el.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  return [el, ctx];
}

/** The same number in [0, 1) for the same place, every time. */
export function hash(x: number, y: number, salt = 0): number {
  let h =
    Math.imul(x + 374761, 668265263) ^
    Math.imul(y + 5987, 374761393) ^
    Math.imul(salt + 7, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function dice(seed: number) {
  let n = 0;
  return () => hash(seed, n++, 91);
}

export function alpha(colour: string, a: number): string {
  const n = Number.parseInt(colour.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export function blend(a: string, b: string, t: number): string {
  const p = Number.parseInt(a.slice(1), 16);
  const q = Number.parseInt(b.slice(1), 16);
  const part = (shift: number) => {
    const from = (p >> shift) & 255;
    return Math.round(from + (((q >> shift) & 255) - from) * t);
  };
  return `#${((part(16) << 16) | (part(8) << 8) | part(0)).toString(16).padStart(6, '0')}`;
}

/** Fills the path, and outlines it in ink when `line` is given. */
export function fill(ctx: Ctx, colour: string, line = 0, ink = INK) {
  ctx.fillStyle = colour;
  ctx.fill();
  if (line) stroke(ctx, ink, line);
}

export function stroke(ctx: Ctx, colour: string, width: number) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function poly(ctx: Ctx, points: readonly (readonly [number, number])[], closed = true) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  if (closed) ctx.closePath();
}

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry = rx, turn = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
}

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, r = 0) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Paints with the origin moved, turned and scaled. */
export function placed(
  ctx: Ctx,
  x: number,
  y: number,
  turn: number,
  scale: number,
  draw: () => void,
) {
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (scale !== 1) ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

/** A rough stone outline around the origin. */
export function lump(ctx: Ctx, r: number, corners: number, seed: number, rough = 0.18) {
  const points: [number, number][] = [];
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * Math.PI * 2 + hash(seed, i, 3) * 0.35;
    const far = r * (1 - rough + hash(seed, i, 5) * rough * 2);
    points.push([Math.cos(a) * far, Math.sin(a) * far]);
  }
  poly(ctx, points);
  return points;
}
