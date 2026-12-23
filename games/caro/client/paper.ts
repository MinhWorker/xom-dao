/** The sheet of squared school paper, the ink on it, and how it unfolds when the board grows. */
import { GROW, START_SIDE } from '../server/game/model.js';
import { type Box, type Extent, type Look, MARGIN } from './layout.js';
import { clamp, ease } from './motion.js';
import { surface } from './sprites.js';
import { inkAt, pointAt, type Stroke, type Writing } from './strokes.js';

/** Each cell is four of the small squares of a school exercise book. */
const FINE = 4;

/** A picture of the sheet with its squares and folds, `cell` pixels a square. */
export function paintSheet({ left, top, cols, rows }: Extent, cell: number, low: boolean) {
  const m = Math.round(MARGIN * cell);
  const { canvas, ctx } = surface(cols * cell + m * 2, rows * cell + m * 2);
  const { width: w, height: h } = canvas;
  const light = ctx.createRadialGradient(w * 0.3, h * 0.18, 0, w * 0.42, h * 0.36, w + h * 0.35);
  light.addColorStop(0, '#fffbf0');
  light.addColorStop(0.45, '#f8f0dd');
  light.addColorStop(1, '#dccdab');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  if (!low) {
    ctx.fillStyle = grain(ctx);
    ctx.fillRect(0, 0, w, h);
  }

  // The small squares, then the cells' own lines, from edge to edge as they are printed.
  const lines = (step: number, colour: string, size: number) => {
    ctx.fillStyle = colour;
    const half = Math.floor(size / 2);
    for (let c = Math.ceil(-m / step); c * step <= cols * cell + m; c++)
      ctx.fillRect(Math.round(m + c * step) - half, 0, size, h);
    for (let r = Math.ceil(-m / step); r * step <= rows * cell + m; r++)
      ctx.fillRect(0, Math.round(m + r * step) - half, w, size);
  };
  if (cell >= 36) lines(cell / FINE, 'rgb(92 104 176 / 0.115)', 1);
  lines(cell, 'rgb(84 92 164 / 0.5)', Math.max(1, Math.round(cell / 44)));

  // Where the sheet was folded: beyond the first squares, every GROW rows or columns.
  const wide = Math.max(3, cell * 0.16);
  for (const [first, count, across] of [
    [left, cols, true],
    [top, rows, false],
  ] as const) {
    for (let at = first + GROW; at < first + count; at += GROW) {
      if (at > 0 && at < START_SIDE) continue;
      const p = m + (at - first) * cell;
      const fold = across
        ? ctx.createLinearGradient(p - wide, 0, p + wide, 0)
        : ctx.createLinearGradient(0, p - wide, 0, p + wide);
      fold.addColorStop(0, 'rgb(96 70 30 / 0)');
      fold.addColorStop(0.47, 'rgb(96 70 30 / 0.17)');
      fold.addColorStop(0.53, 'rgb(255 255 250 / 0.6)');
      fold.addColorStop(1, 'rgb(255 255 250 / 0)');
      ctx.fillStyle = fold;
      if (across) ctx.fillRect(p - wide, 0, wide * 2, h);
      else ctx.fillRect(0, p - wide, w, wide * 2);
    }
  }
  const line = Math.max(1, Math.round(cell / 50));
  ctx.fillStyle = 'rgb(255 255 255 / 0.7)';
  ctx.fillRect(0, 0, w, line);
  ctx.fillRect(0, 0, line, h);
  ctx.fillStyle = 'rgb(120 92 48 / 0.3)';
  ctx.fillRect(0, h - line, w, line);
  ctx.fillRect(w - line, 0, line, h);
  return canvas;
}

/** The fibres of the paper: a faint noise. */
function grain(ctx: CanvasRenderingContext2D): CanvasPattern | string {
  const tile = surface(128, 128);
  const image = tile.ctx.createImageData(128, 128);
  let seed = 7;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    image.data.fill(seed % 255 > 127 ? 255 : 70, i, i + 3);
    image.data[i + 3] = 9;
  }
  tile.ctx.putImageData(image, 0, 0);
  return ctx.createPattern(tile.canvas, 'repeat') ?? 'transparent';
}

/** The outline of a stroke up to `k` of its length, as wide as its ink, `size` pixels a cell. */
function outline(stroke: Stroke, k: number, x: number, y: number, size: number, wide = 1) {
  const path = new Path2D();
  const n = Math.max(1, Math.ceil(k * (stroke.length - 1)));
  const last = stroke.length - 1;
  const points = Array.from({ length: n + 1 }, (_, i) => pointAt(stroke, Math.min(k, i / last)));
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  points.forEach(([px, py, width], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)] as readonly [number, number, number];
    const [bx, by] = points[Math.min(n, i + 1)] as readonly [number, number, number];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const r = (width * wide) / 2;
    const [nx, ny] = [(-(by - ay) / long) * r, ((bx - ax) / long) * r];
    left.push([x + (px + nx) * size, y + (py + ny) * size]);
    right.push([x + (px - nx) * size, y + (py - ny) * size]);
  });
  for (const [i, [px, py]] of [...left, ...right.reverse()].entries())
    if (i) path.lineTo(px, py);
    else path.moveTo(px, py);
  path.closePath();
  for (const [px, py, width] of [points[0], points[n]] as (readonly [number, number, number])[]) {
    const r = (width * wide * size) / 2;
    path.moveTo(x + px * size + r, y + py * size);
    // The same way round as the outline, or the two would cancel where they overlap.
    path.arc(x + px * size, y + py * size, r, 0, Math.PI * 2, true);
  }
  return path;
}

/** Ink on paper: a writing at `t` (0 to 1) around `x`, `y`, `size` pixels a cell. */
export function drawInk(
  ctx: CanvasRenderingContext2D,
  writing: Writing,
  t: number,
  x: number,
  y: number,
  size: number,
  colour: string,
  alpha = 1,
) {
  ctx.save();
  // What is printed under the ink shows through it.
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = colour;
  const done = t >= 1 ? null : inkAt(writing, t);
  writing.strokes.forEach((stroke, i) => {
    const k = done ? (done[i] as number) : 1;
    if (k <= 0) return;
    ctx.globalAlpha = alpha * 0.13;
    ctx.fill(outline(stroke, k, x, y, size, 1.7));
    ctx.globalAlpha = alpha * 0.93;
    ctx.fill(outline(stroke, k, x, y, size));
  });
  // The ball of the pen leaves a paler streak along the middle.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.17;
  ctx.fillStyle = '#fff';
  writing.strokes.forEach((stroke, i) => {
    const k = done ? (done[i] as number) : 1;
    if (k > 0) ctx.fill(outline(stroke, k, x - size * 0.008, y - size * 0.008, size, 0.22));
  });
  ctx.restore();
}

let blur: HTMLCanvasElement | null = null;
const SOFT = 32;
/** A soft shadow under a rectangle, `soft` pixels wide at its edges; `hollow` leaves out the middle,
 * which what casts it hides. */
export function drawShadow(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h }: Box,
  soft: number,
  alpha: number,
  hollow = false,
) {
  if (!blur) {
    const made = surface(SOFT * 2, SOFT * 2);
    const image = made.ctx.createImageData(SOFT * 2, SOFT * 2);
    const edge = (i: number) => ease((SOFT - Math.abs(i + 0.5 - SOFT)) / SOFT);
    for (let i = 0; i < SOFT * SOFT * 4; i++)
      image.data[i * 4 + 3] = 255 * edge(i % (SOFT * 2)) * edge(Math.floor(i / (SOFT * 2)));
    made.ctx.putImageData(image, 0, 0);
    blur = made.canvas;
  }
  const s = Math.min(soft, w / 2, h / 2);
  const out = s / 2;
  const cut = [0, SOFT - 1, SOFT + 1, SOFT * 2];
  const xs = [x - out, x - out + s, x + w + out - s, x + w + out];
  const ys = [y - out, y - out + s, y + h + out - s, y + h + out];
  ctx.globalAlpha = alpha;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const [sx, sy] = [cut[c] as number, cut[r] as number];
      const [dx, dy] = [xs[c] as number, ys[r] as number];
      const [dw, dh] = [(xs[c + 1] as number) - dx, (ys[r + 1] as number) - dy];
      if (dw > 0 && dh > 0 && !(hollow && r === 1 && c === 1))
        ctx.drawImage(
          blur,
          sx,
          sy,
          (cut[c + 1] as number) - sx,
          (cut[r + 1] as number) - sy,
          dx,
          dy,
          dw,
          dh,
        );
    }
  ctx.globalAlpha = 1;
}

export const UNFOLD_MS = 560;
const BOTH_MS = 860;
/** How long the sheet takes to grow from one extent to another: a corner unfolds twice. */
export const unfoldMs = (from: Extent, to: Extent) =>
  from.cols !== to.cols && from.rows !== to.rows ? BOTH_MS : UNFOLD_MS;

/** How far the sideways and the up-and-down flaps are open at `t` of the growth. */
export function openAt(from: Extent, to: Extent, t: number): { x: number; y: number } {
  if (from.cols === to.cols || from.rows === to.rows) return { x: clamp(t), y: clamp(t) };
  return { x: clamp(t * 2), y: clamp(t * 2 - 1) };
}

const STRIPS = 12;
/**
 * Draws the sheet `page` (painted for `to`) while its flaps open from under the old edges:
 * what was there before lies flat, and each flap turns over its fold toward the reader.
 */
export function drawUnfolding(
  ctx: CanvasRenderingContext2D,
  page: HTMLCanvasElement,
  from: Extent,
  to: Extent,
  look: Look,
  t: number,
) {
  const open = openAt(from, to, t);
  const own = page.width / (to.cols + MARGIN * 2);
  const { cell, ox, oy } = look;
  // The edges in board coordinates: with the margin where the sheet does not grow.
  const edge = {
    x0: from.left === to.left ? to.left - MARGIN : from.left,
    x1:
      from.left + from.cols === to.left + to.cols
        ? to.left + to.cols + MARGIN
        : from.left + from.cols,
    y0: from.top === to.top ? to.top - MARGIN : from.top,
    y1:
      from.top + from.rows === to.top + to.rows ? to.top + to.rows + MARGIN : from.top + from.rows,
  };
  const full = {
    x0: to.left - MARGIN,
    x1: to.left + to.cols + MARGIN,
    y0: to.top - MARGIN,
    y1: to.top + to.rows + MARGIN,
  };
  const part = (x0: number, y0: number, x1: number, y1: number) => {
    if (x1 - x0 < 1e-6 || y1 - y0 < 1e-6) return;
    ctx.drawImage(
      page,
      (x0 - full.x0) * own,
      (y0 - full.y0) * own,
      (x1 - x0) * own,
      (y1 - y0) * own,
      ox + x0 * cell,
      oy + y0 * cell,
      (x1 - x0) * cell,
      (y1 - y0) * cell,
    );
  };
  /** A flap over the fold at `fold`, out to `end`, `a` to `b` along it. */
  const flap = (fold: number, end: number, a: number, b: number, across: boolean, k: number) => {
    const long = end - fold;
    if (Math.abs(long) < 1e-6) return;
    // Folded under, only as much of it shows as the old margin did.
    const flat = Math.max(MARGIN / Math.abs(long), Math.sin((ease(k) * Math.PI) / 2));
    const lift = Math.sqrt(1 - flat * flat);
    const middle = (a + b) / 2;
    const at = (u: number, v: number) => {
      const s = 1 + 0.085 * lift * u;
      const p = fold + long * u * flat;
      const q = middle + (v - middle) * s;
      return across ? [ox + p * cell, oy + q * cell] : [ox + q * cell, oy + p * cell];
    };
    const corners = [at(0, a), at(0, b), at(1, b), at(1, a)] as [number, number][];
    const shape = new Path2D();
    for (const [x, y] of corners) shape.lineTo(x, y);
    ctx.save();
    if (lift >= 0.02) ctx.clip(shape);
    const n = lift < 0.02 ? 1 : STRIPS;
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [i / n, (i + 1) / n];
      const [s0, s1] = [fold + long * u0, fold + long * u1];
      const [lo, hi] = [Math.min(s0, s1), Math.max(s0, s1)];
      const [x0, y0] = at(u0, a) as [number, number];
      const [x1, y1] = at(u1, b) as [number, number];
      const source = across
        ? [lo - full.x0, a - full.y0, hi - lo, b - a]
        : [a - full.x0, lo - full.y0, b - a, hi - lo];
      const [sx, sy, sw, sh] = source.map((v) => v * own) as [number, number, number, number];
      // A hair wider, so that no seam shows between two strips.
      const pad = n > 1 ? 0.6 : 0;
      ctx.drawImage(
        page,
        sx,
        sy,
        sw,
        sh,
        Math.min(x0, x1) - (across ? pad : 0),
        Math.min(y0, y1) - (across ? 0 : pad),
        Math.abs(x1 - x0) + (across ? pad * 2 : 0),
        Math.abs(y1 - y0) + (across ? 0 : pad * 2),
      );
    }
    ctx.restore();
    if (lift < 0.02) return;
    const [x0, y0] = at(0, middle) as [number, number];
    const [x1, y1] = at(1, middle) as [number, number];
    const shade = ctx.createLinearGradient(x0, y0, x1 + (x0 === x1 && y0 === y1 ? 1 : 0), y1);
    shade.addColorStop(0, `rgb(84 56 20 / ${(0.42 * lift).toFixed(3)})`);
    shade.addColorStop(1, `rgb(84 56 20 / ${(0.16 * lift).toFixed(3)})`);
    ctx.fillStyle = shade;
    ctx.fill(shape);
  };

  const seen = (fold: number, end: number, k: number) =>
    fold + (end - fold) * (Math.abs(end - fold) < 1e-6 ? 1 : Math.sin((ease(k) * Math.PI) / 2));
  const x0 = seen(edge.x0, full.x0, open.x);
  const x1 = seen(edge.x1, full.x1, open.x);
  const y0 = seen(edge.y0, full.y0, open.y);
  const y1 = seen(edge.y1, full.y1, open.y);
  sheetShadow(
    ctx,
    { x: ox + x0 * cell, y: oy + y0 * cell, w: (x1 - x0) * cell, h: (y1 - y0) * cell },
    cell,
  );
  part(edge.x0, edge.y0, edge.x1, edge.y1);
  flap(edge.x0, full.x0, edge.y0, edge.y1, true, open.x);
  flap(edge.x1, full.x1, edge.y0, edge.y1, true, open.x);
  const [fx0, fx1] = open.x >= 1 ? [full.x0, full.x1] : [edge.x0, edge.x1];
  flap(edge.y0, full.y0, fx0, fx1, false, open.y);
  flap(edge.y1, full.y1, fx0, fx1, false, open.y);
}

/** The shadow a sheet casts on the desk, lying flat (`up` 0) or carried over it. */
export function sheetShadow(ctx: CanvasRenderingContext2D, box: Box, cell: number, up = 0) {
  const unit = Math.max(cell, 24);
  const near = unit * (0.1 + up * 0.8);
  drawShadow(
    ctx,
    { ...box, x: box.x + near * 0.7, y: box.y + near * 1.4 },
    unit * (0.5 + up),
    0.5,
    !up,
  );
  drawShadow(
    ctx,
    { ...box, x: box.x + near * 0.2, y: box.y + near * 0.4 },
    unit * 0.14,
    0.45 * (1 - up),
    !up,
  );
}
