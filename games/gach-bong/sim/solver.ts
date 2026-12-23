/** Solves levels: tells whether one has a single solution, and how much thinking it asks for. */
import type { Level, Need, Spot } from '../server/game/level.js';
import { boxOf, cellsOf, turnsOf } from '../server/game/shapes.js';

/** One way to put a piece down: its cells as two 25-bit halves, and what it adds to each line. */
interface Way {
  spot: Spot;
  low: number;
  high: number;
  /** Cells by line: the columns, then the rows. */
  adds: number[];
}

const HALF = 25;

function waysOf(level: Level): Way[][] {
  const { width, height, board } = level;
  return level.pieces.map(({ shape }) => {
    const ways: Way[] = [];
    for (const turn of turnsOf(shape)) {
      const cells = cellsOf(shape, turn);
      const [w, h] = boxOf(shape, turn);
      for (let y = 0; y + h <= height; y++)
        for (let x = 0; x + w <= width; x++) {
          const at = cells.map(([u, v]) => (y + v) * width + x + u);
          if (at.some((i) => board[i] !== null)) continue;
          const way: Way = {
            spot: [x, y, turn],
            low: 0,
            high: 0,
            adds: new Array(width + height).fill(0),
          };
          for (const [u, v] of cells) {
            way.adds[x + u] = (way.adds[x + u] ?? 0) + 1;
            way.adds[width + y + v] = (way.adds[width + y + v] ?? 0) + 1;
          }
          for (const i of at)
            if (i < HALF) way.low |= 1 << i;
            else way.high |= 1 << (i - HALF);
          ways.push(way);
        }
    }
    return ways;
  });
}

/** What the pieces have to bring to each line, by colour: the numbers less the laid cells. */
function needsOf(level: Level): Need[][] {
  const { width, height } = level;
  return Array.from({ length: level.colours }, (_, c) => {
    const needs = [...(level.columns[c] ?? []), ...(level.rows[c] ?? [])];
    level.board.forEach((cell, i) => {
      if (cell !== c) return;
      for (const line of [i % width, width + Math.floor(i / width)]) {
        const need = needs[line];
        if (typeof need === 'number') needs[line] = need - 1;
      }
    });
    return needs.slice(0, width + height);
  });
}

/** One pass of what can be ruled out at sight; `null` when nothing is left for a piece. */
function sift(colours: number[], needs: Need[][], left: Way[][]): Way[][] | null {
  const lines = needs[0]?.length ?? 0;
  const least = left.map((ways) =>
    Array.from({ length: lines }, (_, l) => Math.min(...ways.map((w) => w.adds[l] ?? 0))),
  );
  const most = left.map((ways) =>
    Array.from({ length: lines }, (_, l) => Math.max(...ways.map((w) => w.adds[l] ?? 0))),
  );
  const sure = left.map((ways) => {
    let low = -1;
    let high = -1;
    for (const w of ways) {
      low &= w.low;
      high &= w.high;
    }
    return { low, high };
  });
  const next = left.map((ways, i) => {
    const c = colours[i] ?? 0;
    const min = new Array<number>(lines).fill(0);
    const max = new Array<number>(lines).fill(0);
    let low = 0;
    let high = 0;
    left.forEach((_, j) => {
      if (j === i) return;
      low |= sure[j]?.low ?? 0;
      high |= sure[j]?.high ?? 0;
      if (colours[j] !== c) return;
      for (let l = 0; l < lines; l++) {
        min[l] = (min[l] ?? 0) + (least[j]?.[l] ?? 0);
        max[l] = (max[l] ?? 0) + (most[j]?.[l] ?? 0);
      }
    });
    return ways.filter(
      (w) =>
        !(w.low & low) &&
        !(w.high & high) &&
        (needs[c] ?? []).every((need, l) => {
          if (need === null) return true;
          const add = w.adds[l] ?? 0;
          return add + (min[l] ?? 0) <= need && add + (max[l] ?? 0) >= need;
        }),
    );
  });
  return next.some((ways) => !ways.length) ? null : next;
}

const size = (left: Way[][]) => left.reduce((n, ways) => n + ways.length, 0);

/** Sifts until nothing more goes; says how many passes it took. */
function settle(colours: number[], needs: Need[][], from: Way[][]) {
  let left = from;
  let passes = 0;
  for (;;) {
    const next = sift(colours, needs, left);
    if (!next) return { left: null, passes };
    if (size(next) === size(left)) return { left: next, passes };
    left = next;
    passes++;
  }
}

/** The solutions of a level, `most` of them at most. */
export function solve(level: Level, most = 2): Spot[][] {
  const colours = level.pieces.map((p) => p.colour);
  const needs = needsOf(level);
  const found: Spot[][] = [];
  const go = (from: Way[][]) => {
    const { left } = settle(colours, needs, from);
    if (!left) return;
    let pick = -1;
    left.forEach((ways, i) => {
      if (ways.length > 1 && (pick < 0 || ways.length < (left[pick]?.length ?? 0))) pick = i;
    });
    if (pick < 0) {
      found.push(left.map((ways) => ways[0]?.spot as Spot));
      return;
    }
    for (const way of left[pick] ?? []) {
      go(left.map((ways, i) => (i === pick ? [way] : ways)));
      if (found.length >= most) return;
    }
  };
  const ways = waysOf(level);
  if (ways.every((w) => w.length)) go(ways);
  return found;
}

/**
 * How hard a level is: the passes of plain elimination it takes, and, dearer, the times a player has to
 * try a piece somewhere and see that it leads nowhere.
 */
export function rate(level: Level): number {
  const colours = level.pieces.map((p) => p.colour);
  const needs = needsOf(level);
  const all = waysOf(level);
  const first = settle(colours, needs, all);
  let left = first.left;
  let score = first.passes + Math.log2(size(all));
  while (left?.some((ways) => ways.length > 1)) {
    const now: Way[][] = left;
    const next = now.map((ways, i) =>
      ways.length === 1
        ? ways
        : ways.filter((way) => {
            const { left: rest } = settle(
              colours,
              needs,
              now.map((w, j) => (i === j ? [way] : w)),
            );
            if (!rest) score += 0.6;
            return rest;
          }),
    );
    if (size(next) === size(now)) return score + 40;
    const then = settle(colours, needs, next);
    score += 3 + then.passes;
    left = then.left;
  }
  return score;
}
