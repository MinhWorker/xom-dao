/** The raked gravel the board stands in: rings around what stands on it, straight furrows between. */
import { clamp } from './motion.js';
import { DEPTH, surface } from './sprites.js';

/** What the rake went round, in canvas pixels on the ground: a box (`r` rounds it) or, with no sides, a
 * circle. */
export interface Island {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  r: number;
}

/** How many furrows go round. */
const RINGS = 4;

/** How far a point is from the nearest island, in pixels on the level ground. */
export function shore(islands: readonly Island[], x: number, y: number): number {
  let near = Number.POSITIVE_INFINITY;
  for (const o of islands) {
    const dx = Math.max(0, Math.abs(x - o.x) - o.halfW);
    const dy = Math.max(0, (Math.abs(y - o.y) - o.halfH) / DEPTH);
    near = Math.min(near, Math.sqrt(dx * dx + dy * dy) - o.r);
  }
  return near;
}

/** The gravel's height, 0 to 1, with furrows `furrow` pixels apart. */
export function raked(islands: readonly Island[], x: number, y: number, furrow: number): number {
  const d = shore(islands, x, y);
  const u = d < furrow * RINGS ? d / furrow : y / DEPTH / furrow;
  const k = u - Math.floor(u);
  // Broad round ridges between narrow cuts.
  const c = (2 * k - 1) * (2 * k - 1);
  return Math.sqrt(1 - c * c);
}

/** Paints the gravel over all of `ctx`, around the board (the first island) and the rest. `lamp` is the middle of the light. */
export function paintGravel(
  ctx: CanvasRenderingContext2D,
  islands: readonly Island[],
  furrow: number,
  ratio: number,
  lamp: { x: number; y: number; far: number },
) {
  const { width, height } = ctx.canvas;
  // One height for each CSS pixel is as fine as the furrows need.
  const q = Math.max(1, ratio);
  const [w, h] = [Math.ceil(width / q) + 1, Math.ceil(height / q) + 1];
  const heights = new Float32Array(w * h);
  // Nobody sees what lies under the board, the first island.
  const board = islands[0] as Island;
  const under = (x: number, y: number) =>
    Math.abs(x * q - board.x) < board.halfW && Math.abs(y * q - board.y) < board.halfH;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (!under(x, y)) heights[y * w + x] = raked(islands, x * q, y * q, furrow);
  const { canvas, ctx: g } = surface(w, h);
  const image = g.createImageData(w, h);
  const steep = (furrow / q) * 0.2;
  let seed = 7;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (under(x, y)) continue;
      const i = y * w + x;
      const here = heights[i] as number;
      const dx =
        (x + 1 < w ? (heights[i + 1] as number) : here) - (x ? (heights[i - 1] as number) : here);
      const dy =
        (y + 1 < h ? (heights[i + w] as number) : here) - (y ? (heights[i - w] as number) : here);
      seed = (seed * 16807) % 2147483647;
      const grit = (seed / 2147483647 - 0.5) * 0.15;
      // Light from the upper left; the cuts lie in shade.
      const lit = 0.6 + (dx * 0.5 + dy * 0.75) * steep * 0.4 + here * 0.15 + grit;
      const far = Math.hypot(x * q - lamp.x, y * q - lamp.y) / lamp.far;
      const k = Math.max(0.05, lit) * (1 - 0.72 * clamp(far) ** 1.5);
      image.data.set([134 * k + 9, 142 * k + 11, 156 * k + 16, 255], i * 4);
    }
  g.putImageData(image, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, w, h, 0, 0, w * q, h * q);
}
