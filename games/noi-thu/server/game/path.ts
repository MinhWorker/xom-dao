/** Which tiles a rope can join: over open water, with at most two bends, also around the outside. */
import { type Point, WATER } from './model.js';

export interface Board {
  w: number;
  h: number;
  cells: readonly number[];
}

/** Open water; the ring of cells around the board is always open. */
const open = ({ w, h, cells }: Board, x: number, y: number) =>
  x < 0 || y < 0 || x >= w || y >= h || cells[y * w + x] === WATER;

/** Whether the water between two points of one row or column is open, the ends left out. */
function clear(board: Board, [ax, ay]: Point, [bx, by]: Point): boolean {
  const dx = Math.sign(bx - ax);
  const dy = Math.sign(by - ay);
  let x = ax + dx;
  let y = ay + dy;
  while (x !== bx || y !== by) {
    if (!open(board, x, y)) return false;
    x += dx;
    y += dy;
  }
  return true;
}

const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** The shortest way from cell `a` to cell `b` as its ends and bends, or `null`. */
export function pathOf(board: Board, a: number, b: number): Point[] | null {
  const { w, h } = board;
  if (a === b) return null;
  const from: Point = [a % w, Math.floor(a / w)];
  const to: Point = [b % w, Math.floor(b / w)];
  let best: Point[] | null = null;
  let least = Number.POSITIVE_INFINITY;
  const consider = (p: Point, q: Point) => {
    const length =
      Math.abs(p[0] - from[0]) +
      Math.abs(p[1] - from[1]) +
      Math.abs(q[0] - p[0]) +
      Math.abs(q[1] - p[1]) +
      Math.abs(to[0] - q[0]) +
      Math.abs(to[1] - q[1]);
    if (length >= least) return;
    if (!same(p, from) && !open(board, ...p)) return;
    if (!same(q, to) && !open(board, ...q)) return;
    if (same(p, to) || same(q, from)) {
      if (from[0] !== to[0] && from[1] !== to[1]) return;
      if (!clear(board, from, to)) return;
    } else if (!clear(board, from, p) || !clear(board, p, q) || !clear(board, q, to)) return;
    least = length;
    best = [from, p, q, to].filter((point, i, all) => i === 0 || !same(point, all[i - 1] as Point));
  };
  for (let x = -1; x <= w; x++) consider([x, from[1]], [x, to[1]]);
  for (let y = -1; y <= h; y++) consider([from[0], y], [to[0], y]);
  return best;
}
