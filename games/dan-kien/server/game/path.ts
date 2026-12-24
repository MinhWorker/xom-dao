/** Lines on the floor: how far, how near, and the way around what stands there. */
import { type Block, MAP, NEST, ZONES } from './content.js';

/** Ants keep this far from what they walk around. */
const CLEAR = 10;
const CELL = 20;
const COLS = MAP.w / CELL;
const ROWS = MAP.h / CELL;

const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** The distance from a point to a segment. */
function toSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const all = dx * dx + dy * dy;
  const k = all ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / all)) : 0;
  return hypot(x - ax - dx * k, y - ay - dy * k);
}

export const toBlock = (b: Block, x: number, y: number) =>
  toSegment(x, y, b.x, b.y, b.x2 ?? b.x, b.y2 ?? b.y) - b.r;

export const blocked = (zone: number, x: number, y: number, clear = CLEAR) =>
  ZONES[zone]?.blocks.some((b) => toBlock(b, x, y) < clear) ?? false;

/** Whether a straight walk meets nothing. */
function open(zone: number, ax: number, ay: number, bx: number, by: number) {
  const steps = Math.ceil(hypot(bx - ax, by - ay) / 7);
  for (let i = 0; i <= steps; i++) {
    const k = steps ? i / steps : 0;
    if (blocked(zone, ax + (bx - ax) * k, ay + (by - ay) * k)) return false;
  }
  return true;
}

const grids: (Uint8Array | undefined)[] = [];
function gridOf(zone: number) {
  let grid = grids[zone];
  if (!grid) {
    grid = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < grid.length; i++) {
      const x = ((i % COLS) + 0.5) * CELL;
      const y = (Math.floor(i / COLS) + 0.5) * CELL;
      grid[i] = blocked(zone, x, y, CLEAR + 4) ? 1 : 0;
    }
    grids[zone] = grid;
  }
  return grid;
}

const cellOf = (x: number, y: number) =>
  Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))) +
  COLS * Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));

/** The short way from a to b around everything, both ends included, as x, y, x, y... */
export function route(zone: number, ax: number, ay: number, bx: number, by: number): number[] {
  if (open(zone, ax, ay, bx, by)) return [ax, ay, bx, by];
  const grid = gridOf(zone);
  const from = cellOf(bx, by);
  const goal = cellOf(ax, ay);
  // Rounds of relaxing the cells changed in the last: few cells, and the same on every machine.
  const far = new Float64Array(COLS * ROWS).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(COLS * ROWS).fill(-1);
  far[from] = 0;
  let edge = [from];
  while (edge.length) {
    const wave: number[] = [];
    for (const cell of edge) {
      const cx = cell % COLS;
      const cy = (cell - cx) / COLS;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if ((!dx && !dy) || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const to = y * COLS + x;
          if (grid[to] && to !== goal) continue;
          const cost = (far[cell] as number) + (dx && dy ? Math.SQRT2 : 1);
          if (cost >= (far[to] as number) - 1e-9) continue;
          far[to] = cost;
          next[to] = cell;
          wave.push(to);
        }
      }
    }
    edge = wave;
  }
  const way = [ax, ay];
  for (let cell = next[goal] as number; cell >= 0 && cell !== from; cell = next[cell] as number)
    way.push(((cell % COLS) + 0.5) * CELL, (Math.floor(cell / COLS) + 0.5) * CELL);
  way.push(bx, by);
  return straighten(zone, way);
}

/** Leaves out every corner that can be cut. */
function straighten(zone: number, way: number[]) {
  const out = way.slice(0, 2);
  let at = 0;
  const last = way.length / 2 - 1;
  while (at < last) {
    let to = last;
    while (
      to > at + 1 &&
      !open(
        zone,
        way[at * 2] as number,
        way[at * 2 + 1] as number,
        way[to * 2] as number,
        way[to * 2 + 1] as number,
      )
    )
      to--;
    out.push(way[to * 2] as number, way[to * 2 + 1] as number);
    at = to;
  }
  return out;
}

const inside = (x: number, most: number) => Math.max(8, Math.min(most - 8, x));

/** A stroke as ants can walk it: where it crosses something it goes around. */
export function walkable(zone: number, pts: readonly number[]): number[] {
  const out: number[] = [];
  let detours = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const x = inside(pts[i] as number, MAP.w);
    const y = inside(pts[i + 1] as number, MAP.h);
    if (blocked(zone, x, y)) continue;
    const ax = out.at(-2);
    const ay = out.at(-1);
    if (ax === undefined || ay === undefined) {
      out.push(x, y);
      continue;
    }
    if (ax === x && ay === y) continue;
    if (open(zone, ax, ay, x, y)) out.push(x, y);
    else {
      if (++detours > 8) break;
      out.push(...route(zone, ax, ay, x, y).slice(2));
    }
  }
  return out;
}

/** A line with its lengths worked out. */
export interface Walk {
  length: number;
  /** Where one is `s` from the start, and which way the line goes there. */
  at(s: number): { x: number; y: number; dx: number; dy: number };
  /** How near a point the line comes, and how far along. */
  near(x: number, y: number): { far: number; s: number };
}

const walks = new WeakMap<readonly number[], Walk>();

export function walkOf(pts: readonly number[]): Walk {
  const known = walks.get(pts);
  if (known) return known;
  const sums = [0];
  for (let i = 2; i < pts.length; i += 2) {
    const step = hypot(
      (pts[i] as number) - (pts[i - 2] as number),
      (pts[i + 1] as number) - (pts[i - 1] as number),
    );
    sums.push((sums.at(-1) as number) + step);
  }
  const length = sums.at(-1) as number;
  const walk: Walk = {
    length,
    at(s) {
      let lo = 0;
      let hi = sums.length - 2;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if ((sums[mid] as number) <= s) lo = mid;
        else hi = mid - 1;
      }
      const ax = pts[lo * 2] as number;
      const ay = pts[lo * 2 + 1] as number;
      const bx = pts[lo * 2 + 2] ?? ax;
      const by = pts[lo * 2 + 3] ?? ay;
      const from = sums[lo] as number;
      const long = (sums[lo + 1] ?? from) - from || 1;
      const k = Math.max(0, Math.min(1, (s - from) / long));
      return {
        x: ax + (bx - ax) * k,
        y: ay + (by - ay) * k,
        dx: (bx - ax) / long,
        dy: (by - ay) / long,
      };
    },
    near(x, y) {
      let far = Number.POSITIVE_INFINITY;
      let s = 0;
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const ax = pts[i] as number;
        const ay = pts[i + 1] as number;
        const dx = (pts[i + 2] as number) - ax;
        const dy = (pts[i + 3] as number) - ay;
        const all = dx * dx + dy * dy || 1;
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / all));
        const d = hypot(x - ax - dx * k, y - ay - dy * k);
        if (d < far) {
          far = d;
          s = (sums[i / 2] as number) + Math.sqrt(all) * k;
        }
      }
      return { far, s };
    },
  };
  walks.set(pts, walk);
  return walk;
}

/** The first `s` of a line, as points. */
export function upTo(pts: readonly number[], s: number): number[] {
  const walk = walkOf(pts);
  const out = pts.slice(0, 2);
  let sum = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const x = pts[i] as number;
    const y = pts[i + 1] as number;
    sum += hypot(x - (pts[i - 2] as number), y - (pts[i - 1] as number));
    if (sum >= s) break;
    out.push(x, y);
  }
  const end = walk.at(s);
  out.push(end.x, end.y);
  return out;
}

/**
 * The trail a stroke makes: from the nest, whichever end it was drawn from, or branching off a
 * trail that is there already. `null` if it leads nowhere.
 */
export function trailFrom(
  zone: number,
  stroke: readonly number[],
  trails: readonly { pts: number[]; gone: boolean }[],
): number[] | null {
  let line = walkable(zone, stroke);
  if (line.length < 4) return null;
  const toNest = (i: number) =>
    hypot((line[i] as number) - NEST.x, (line[i + 1] as number) - NEST.y);
  if (toNest(line.length - 2) < 70 && toNest(0) > 70) {
    const turned: number[] = [];
    for (let i = line.length - 2; i >= 0; i -= 2)
      turned.push(line[i] as number, line[i + 1] as number);
    line = turned;
  }
  const x = line[0] as number;
  const y = line[1] as number;
  let start: number[];
  if (toNest(0) <= 70) start = [NEST.x, NEST.y];
  else {
    let best: { far: number; s: number; pts: number[] } | null = null;
    for (const { pts, gone } of trails) {
      if (gone) continue;
      const near = walkOf(pts).near(x, y);
      if (near.far < 30 && near.far < (best?.far ?? 30)) best = { ...near, pts };
    }
    start = best ? upTo(best.pts, best.s) : route(zone, NEST.x, NEST.y, x, y);
  }
  const pts = walkable(zone, [...start, ...line]).map((v) => Math.round(v * 10) / 10);
  return pts.length >= 4 && walkOf(pts).length > 50 ? pts : null;
}
