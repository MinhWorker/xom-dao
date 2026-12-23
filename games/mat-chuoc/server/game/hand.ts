/**
 * How far a hand is from winning, what it waits for, and every way to read a winning hand.
 * A hand is the concealed tiles as counts of the 34 kinds, plus how many sets are already open.
 */
import { EAST, isEdge, KINDS, type Kind } from './tiles.js';

/** `most[pair][sets]`: the most two-tile shapes beside that many sets (−1: can't be). */
type SuitBest = Int8Array;
const SETS = 5;
const memo = new Map<number, SuitBest>();
const MEMO_MAX = 60_000;

/** The best splits of one suit's counts into sets, a pair and two-tile shapes. */
function suitBest(c: number[], runs: boolean): SuitBest {
  let key = runs ? 1 : 0;
  for (const n of c) key = key * 5 + n;
  const known = memo.get(key);
  if (known) return known;
  const best = new Int8Array(2 * SETS).fill(-1);
  const i = c.findIndex((n) => n > 0);
  if (i < 0) best[0] = 0;
  else {
    const take = (from: readonly number[], pair: number, set: number, shape: number) => {
      for (const j of from) (c[j] as number)--;
      const rest = suitBest(c, runs);
      for (const j of from) (c[j] as number)++;
      for (let p = 0; p + pair < 2; p++)
        for (let s = 0; s + set < SETS; s++) {
          const shapes = rest[p * SETS + s] as number;
          if (shapes < 0) continue;
          const at = (p + pair) * SETS + s + set;
          if (shapes + shape > (best[at] as number)) best[at] = shapes + shape;
        }
    };
    const n = c[i] as number;
    const next = runs && (c[i + 1] ?? 0) > 0;
    const after = runs && (c[i + 2] ?? 0) > 0;
    take([i], 0, 0, 0);
    if (n >= 3) take([i, i, i], 0, 1, 0);
    if (n >= 2) {
      take([i, i], 1, 0, 0);
      take([i, i], 0, 0, 1);
    }
    if (next && after) take([i, i + 1, i + 2], 0, 1, 0);
    if (next) take([i, i + 1], 0, 0, 1);
    if (after) take([i, i + 2], 0, 0, 1);
  }
  if (memo.size > MEMO_MAX) memo.clear();
  memo.set(key, best);
  return best;
}

/** Tiles still needed before the hand is one away (−1: it has won, 0: it waits). */
export function shanten(counts: readonly number[], open: number): number {
  let sum = new Int8Array(2 * SETS).fill(-1);
  sum[0] = 0;
  for (let suit = 0; suit < 4; suit++) {
    const part = suitBest(counts.slice(suit * 9, suit * 9 + (suit < 3 ? 9 : 7)), suit < 3);
    const next = new Int8Array(2 * SETS).fill(-1);
    for (let p = 0; p < 2; p++)
      for (let s = 0; s < SETS; s++) {
        const a = sum[p * SETS + s] as number;
        if (a < 0) continue;
        for (let q = 0; p + q < 2; q++)
          for (let t = 0; s + t < SETS; t++) {
            const b = part[q * SETS + t] as number;
            const at = (p + q) * SETS + s + t;
            if (b >= 0 && a + b > (next[at] as number)) next[at] = a + b;
          }
      }
    sum = next;
  }
  let best = 8;
  for (let p = 0; p < 2; p++)
    for (let s = 0; s + open < SETS; s++) {
      const shapes = sum[p * SETS + s] as number;
      if (shapes < 0) continue;
      const sets = s + open;
      best = Math.min(best, 8 - 2 * sets - Math.min(shapes, 4 - sets) - p);
    }
  if (open === 0) {
    const pairs = counts.filter((n) => n >= 2).length;
    const kinds = counts.filter((n) => n > 0).length;
    best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds));
    let edges = 0;
    let twin = 0;
    for (let k = 0; k < KINDS; k++) {
      if (!isEdge(k) || !counts[k]) continue;
      edges++;
      if ((counts[k] as number) >= 2) twin = 1;
    }
    best = Math.min(best, 13 - edges - twin);
  }
  return best;
}

/** The kinds that bring a hand (of 3n + 1 tiles) closer to winning. */
export function useful(counts: readonly number[], open: number, now = shanten(counts, open)) {
  const c = [...counts];
  const out: Kind[] = [];
  for (let k = 0; k < KINDS; k++) {
    if ((c[k] as number) >= 4) continue;
    (c[k] as number)++;
    if (shanten(c, open) < now) out.push(k);
    (c[k] as number)--;
  }
  return out;
}

/** The kinds a hand (of 3n + 1 tiles) wins with; none unless it is one away. */
export const waits = (counts: readonly number[], open: number): Kind[] =>
  shanten(counts, open) === 0 ? useful(counts, open, 0) : [];

export interface HandSet {
  run: boolean;
  /** Its (lowest) kind. */
  kind: Kind;
}
/** One way to read a winning hand's concealed tiles. */
export interface Reading {
  pair: Kind;
  sets: HandSet[];
}

/** Every way to split the concealed tiles into sets and one pair. */
export function readings(counts: readonly number[]): Reading[] {
  const c = [...counts];
  const out: Reading[] = [];
  const sets: HandSet[] = [];
  const walk = (pair: Kind) => {
    const i = c.findIndex((n) => n > 0);
    if (i < 0) {
      out.push({ pair, sets: [...sets] });
      return;
    }
    const step = (from: number[], run: boolean) => {
      for (const j of from) (c[j] as number)--;
      sets.push({ run, kind: i });
      walk(pair);
      sets.pop();
      for (const j of from) (c[j] as number)++;
    };
    if ((c[i] as number) >= 3) step([i, i, i], false);
    if (i < EAST && i % 9 < 7 && c[i + 1] && c[i + 2]) step([i, i + 1, i + 2], true);
  };
  for (let k = 0; k < KINDS; k++) {
    if ((c[k] as number) < 2) continue;
    (c[k] as number) -= 2;
    walk(k);
    (c[k] as number) += 2;
  }
  return out;
}

export const isSevenPairs = (counts: readonly number[]) =>
  counts.filter((n) => n === 2).length === 7;

export const isThirteen = (counts: readonly number[]) =>
  counts.every((n, k) => (isEdge(k) ? n > 0 : n === 0)) && counts.reduce((a, b) => a + b, 0) === 14;
