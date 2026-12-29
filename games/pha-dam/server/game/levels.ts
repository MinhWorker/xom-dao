/**
 * Reads a level from its line of text: `fruit / land / things [/ wind]`.
 *
 * - `fruit`: a letter each, in the order they are shot (`FRUITS` in `pieces.ts`).
 * - `land`: heights of the ground from left to right as `x,y`, with `~` where there is water; `.` is flat ground.
 * - `things`: a kind and where its middle is, `tp16`; it is set down on whatever is already there. `@y` sets it
 *   down on the highest thing that is not above `y`. A block's kind is its stuff and its form (`tp`: a bamboo post).
 *   `=x,y,w` is a shelf on poles, its top at `y`.
 * - `wind`: how it pushes what flies, in m/s².
 */

import { type Body, type Ground, POLYGON } from './physics.js';
import { FRUIT_LIST, FRUITS, type Fruit, isPiece, pieceOf } from './pieces.js';

export interface Shelf {
  x: number;
  y: number;
  w: number;
}

export interface Level {
  fruits: Fruit[];
  /** The top of the land, piece after piece; water lies between two pieces. */
  land: [number, number][][];
  shelves: Shelf[];
  bodies: Body[];
  wind: number;
  ground: Ground[];
}

/** Where the world ends: beyond it nothing comes back. */
export const EDGE = { left: -14, right: 40, bottom: -7 };
/** The water's top. */
export const WATER = -0.7;
export const SHELF = 0.35;

export function readLevel(written: string): Level {
  const [fruit = '', soil = '.', things = '', wind = '0'] = written.split('/').map((s) => s.trim());
  const land = readLand(soil);
  const shelves: Shelf[] = [];
  const bodies: Body[] = [];
  for (const word of things.split(/\s+/).filter(Boolean)) {
    if (word[0] === '=') {
      const [x = 0, y = 0, w = 1] = word.slice(1).split(',').map(Number);
      shelves.push({ x, y, w });
      continue;
    }
    const [, kind = '', at, under] = /^([a-zA-Z]+)(-?[\d.]+)(?:@(-?[\d.]+))?$/.exec(word) ?? [];
    if (!isPiece(kind)) throw new Error(`"${word}" is no piece`);
    const x = Number(at);
    const top = under === undefined ? 1e9 : Number(under);
    const { hp } = pieceOf(kind);
    const y = restOn(land, shelves, bodies, kind, x, top);
    bodies.push({
      ...{ id: bodies.length + 1, kind, x, y, a: 0, vx: 0, vy: 0, w: 0 },
      ...{ hp, slow: 0, asleep: true },
    });
  }
  return {
    fruits: [...fruit].map((letter) => {
      const found = FRUIT_LIST.find((id) => FRUITS[id].letter === letter);
      if (!found) throw new Error(`"${letter}" is no fruit`);
      return found;
    }),
    land,
    shelves,
    bodies,
    wind: Number(wind),
    ground: [
      ...land.flatMap(soilOf),
      ...shelves.map(({ x, y, w }) => ({
        corners: POLYGON(w, SHELF).map(([cx, cy]): [number, number] => [
          x + cx,
          y - SHELF / 2 + cy,
        ]),
        hidden: [false, false, false, false],
      })),
    ],
  };
}

function readLand(soil: string): [number, number][][] {
  if (soil === '.')
    return [
      [
        [EDGE.left, 0],
        [EDGE.right, 0],
      ],
    ];
  return soil.split('~').map((part) =>
    part
      .trim()
      .split(/\s+/)
      .map((spot): [number, number] => {
        const [x = 0, y = 0] = spot.split(',').map(Number);
        return [x, y];
      }),
  );
}

/** The ground under a run of heights: a piece for each stretch, whose sides against the next are hidden. */
function soilOf(tops: [number, number][]): Ground[] {
  const out: Ground[] = [];
  for (let i = 0; i + 1 < tops.length; i++) {
    const [x0, y0] = tops[i] as [number, number];
    const [x1, y1] = tops[i + 1] as [number, number];
    if (x1 <= x0) continue;
    const before = tops[i - 1];
    const after = tops[i + 2];
    out.push({
      corners: [
        [x0, EDGE.bottom],
        [x1, EDGE.bottom],
        [x1, y1],
        [x0, y0],
      ],
      // A cliff keeps its side: the stretch before or after it starts at the same `x`.
      hidden: [true, !!after && after[0] > x1, false, !!before && before[0] < x0],
    });
  }
  return out;
}

/** How high the land is at `x`; far below where there is water. */
export function heightAt(land: Level['land'], x: number): number {
  let high = EDGE.bottom;
  for (const tops of land)
    for (let i = 0; i + 1 < tops.length; i++) {
      const [x0, y0] = tops[i] as [number, number];
      const [x1, y1] = tops[i + 1] as [number, number];
      if (x < x0 || x > x1 || x1 === x0) continue;
      high = Math.max(high, y0 + ((x - x0) / (x1 - x0)) * (y1 - y0));
    }
  return high;
}

/** How high the middle of a thing is when it is set down at `x`. */
function restOn(
  land: Level['land'],
  shelves: readonly Shelf[],
  bodies: readonly Body[],
  kind: string,
  x: number,
  under: number,
): number {
  const [w] = pieceOf(kind).size;
  const half = w / 2 - 0.03;
  let top = Math.max(heightAt(land, x - half), heightAt(land, x), heightAt(land, x + half));
  for (const s of shelves)
    if (s.y <= under && Math.abs(s.x - x) < s.w / 2 + half) top = Math.max(top, s.y);
  for (const b of bodies) {
    const [bw, bh] = pieceOf(b.kind).size;
    const high = b.y + (b.kind[1] === 'r' ? (bh * 2) / 3 : bh / 2);
    if (high <= under + 0.01 && Math.abs(b.x - x) < bw / 2 - 0.03 + half) top = Math.max(top, high);
  }
  const { size } = pieceOf(kind);
  return Math.round((top + (kind[1] === 'r' ? size[1] / 3 : size[1] / 2)) * 1e4) / 1e4;
}
