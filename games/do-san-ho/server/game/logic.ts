/**
 * What can be known for certain of a reef from what is open: the rules' hints, and the level maker's proof
 * that no level ever needs a guess. It never looks at a cell that is not open.
 */
import { inOneRow, type Level } from './level.js';

/** What is known of a cell. */
export const HIDDEN = 0;
export const SAFE = 1;
export const URCHIN = 2;
export type Known = 0 | 1 | 2;

/** How a finding is reached: from one creature, from two together, or by trying out what cannot be. */
export type Way = 'one' | 'two' | 'try';
export const WAYS: readonly Way[] = ['one', 'two', 'try'];

export interface Finding {
  cells: number[];
  /** What they are: all the same. */
  urchin: boolean;
  /** The creatures that tell; -1 is the number of urchins in the whole reef. */
  clues: number[];
  way: Way;
}

/** What one creature says about the cells still hidden. */
interface Clue {
  id: number;
  hidden: number[];
  /** How many of them are urchins. */
  need: number;
  /** For octopuses and starfish: every way their urchins can lie, as sets of `hidden`'s bits. */
  ways: number[] | null;
}

/** The longest chain of creatures a `try` may take: more than that nobody can follow. */
const LONGEST = 5;

function clueOf(level: Level, known: readonly Known[], id: number): Clue {
  const scope = level.scopes[id] as number[];
  const hidden = scope.filter((i) => known[i] === HIDDEN);
  const need = (level.counts[id] as number) - scope.filter((i) => known[i] === URCHIN).length;
  const kind = level.cells[id]?.kind;
  if (kind !== 'octopus' && kind !== 'star') return { id, hidden, need, ways: null };
  const around = level.around[id] as number[];
  const ways: number[] = [];
  for (let set = 0; set < 1 << hidden.length; set++) {
    let size = 0;
    for (let b = set; b; b &= b - 1) size++;
    if (size !== need) continue;
    const sides = around.map(
      (i) => i >= 0 && (known[i] === URCHIN || (set >> hidden.indexOf(i)) % 2 === 1),
    );
    if (inOneRow(sides) === (kind === 'octopus')) ways.push(set);
  }
  return { id, hidden, need, ways };
}

function cluesOf(level: Level, known: readonly Known[], total: boolean): Clue[] {
  const out: Clue[] = [];
  level.cells.forEach(({ kind }, i) => {
    if (kind === null || kind === 'clam' || known[i] !== SAFE) return;
    const clue = clueOf(level, known, i);
    if (clue.hidden.length) out.push(clue);
  });
  if (total) {
    const hidden = known.flatMap((k, i) => (k === HIDDEN ? [i] : []));
    out.push({
      id: -1,
      hidden,
      need: level.urchins - known.filter((k) => k === URCHIN).length,
      ways: null,
    });
  }
  return out;
}

/** What must be so by one creature alone; `null` when it cannot be satisfied. */
function byOne({ hidden, need, ways }: Clue): { safe: number[]; urchins: number[] } | null {
  if (!ways) {
    if (need < 0 || need > hidden.length) return null;
    return {
      safe: need === 0 ? hidden : [],
      urchins: need === hidden.length ? hidden : [],
    };
  }
  if (!ways.length) return null;
  const every = ways.reduce((a, b) => a & b);
  const some = ways.reduce((a, b) => a | b);
  return {
    safe: hidden.filter((_, i) => !((some >> i) & 1)),
    urchins: hidden.filter((_, i) => (every >> i) & 1),
  };
}

/** What must be so by two creatures that look at some of the same cells. */
function byTwo(a: Clue, b: Clue): { safe: number[]; urchins: number[] } {
  const shared = a.hidden.filter((i) => b.hidden.includes(i));
  const none = { safe: [], urchins: [] };
  if (!shared.length) return none;
  /** Whether a cell can be safe, and whether it can be an urchin. */
  const can = new Map<number, [boolean, boolean]>();
  for (const i of [...a.hidden, ...b.hidden]) can.set(i, [false, false]);
  const allow = (i: number, urchin: boolean) => {
    const c = can.get(i);
    if (c) c[urchin ? 1 : 0] = true;
  };
  /** Allows what `size` alike cells can be with `need` urchins among them. */
  const allowAny = (cells: number[], need: number) => {
    for (const i of cells) {
      if (need < cells.length) allow(i, false);
      if (need > 0) allow(i, true);
    }
  };
  if (!a.ways && !b.ways) {
    const onlyA = a.hidden.filter((i) => !shared.includes(i));
    const onlyB = b.hidden.filter((i) => !shared.includes(i));
    for (let k = 0; k <= shared.length; k++) {
      const [needA, needB] = [a.need - k, b.need - k];
      if (needA < 0 || needA > onlyA.length || needB < 0 || needB > onlyB.length) continue;
      allowAny(shared, k);
      allowAny(onlyA, needA);
      allowAny(onlyB, needB);
    }
  } else {
    const [first, second] = a.ways ? [a, b] : [b, a];
    const rest = second.hidden.filter((i) => !first.hidden.includes(i));
    const inFirst = second.hidden.map((i) => first.hidden.indexOf(i));
    for (const set of first.ways ?? []) {
      const lies = (n: number) => ((set >> n) & 1) === 1;
      let fits = false;
      if (second.ways) {
        for (const other of second.ways) {
          if (!inFirst.every((n, i) => n < 0 || lies(n) === (((other >> i) & 1) === 1))) continue;
          fits = true;
          second.hidden.forEach((cell, i) => {
            allow(cell, ((other >> i) & 1) === 1);
          });
        }
      } else {
        const need = second.need - inFirst.filter((n) => n >= 0 && lies(n)).length;
        fits = need >= 0 && need <= rest.length;
        if (fits) allowAny(rest, need);
      }
      if (fits)
        first.hidden.forEach((cell, n) => {
          allow(cell, lies(n));
        });
    }
  }
  const all = [...can];
  // Neither is possible only when what is known is wrong.
  if (all.some(([, [safe, urchin]]) => !safe && !urchin)) return none;
  return {
    safe: all.filter(([, [, urchin]]) => !urchin).map(([i]) => i),
    urchins: all.filter(([, [safe]]) => !safe).map(([i]) => i),
  };
}

const findings = (
  { safe, urchins }: { safe: number[]; urchins: number[] },
  clues: number[],
  way: Way,
): Finding[] => [
  ...(safe.length ? [{ cells: safe, urchin: false, clues, way }] : []),
  ...(urchins.length ? [{ cells: urchins, urchin: true, clues, way }] : []),
];

/** Supposes `cell` is what `as` says and follows single creatures; the ones that end in a contradiction. */
function refute(
  level: Level,
  known: readonly Known[],
  clues: readonly Clue[],
  cell: number,
  as: Known,
): number[] | null {
  const now = known.slice();
  now[cell] = as;
  /** What each supposed cell follows from. */
  const from = new Map<number, number>([[cell, -2]]);
  const chain = (id: number, seen: Set<number>) => {
    if (seen.has(id)) return seen;
    seen.add(id);
    const step = before.get(id) ?? (level.scopes[id] as number[]).filter((i) => from.has(i));
    for (const i of step) {
      const why = from.get(i) as number;
      if (why !== -2) chain(why, seen);
    }
    return seen;
  };
  /** The supposed cells a creature had seen when it was used. */
  const before = new Map<number, number[]>();
  for (let round = 0; round < LONGEST; round++) {
    let moved = false;
    for (const { id } of clues) {
      if (id < 0) continue;
      const scope = level.scopes[id] as number[];
      const seen = scope.filter((i) => from.has(i));
      if (!seen.length) continue;
      const clue = clueOf(level, now, id);
      const must = byOne(clue);
      if (!must) {
        before.set(id, seen);
        const used = [...chain(id, new Set())];
        return used.length <= LONGEST ? used : null;
      }
      if (!must.safe.length && !must.urchins.length) continue;
      if (!before.has(id)) before.set(id, seen);
      for (const i of must.safe) now[i] = SAFE;
      for (const i of must.urchins) now[i] = URCHIN;
      for (const i of [...must.safe, ...must.urchins]) from.set(i, id);
      moved = true;
    }
    if (!moved) return null;
  }
  return null;
}

/**
 * Everything that the easiest way that finds anything tells (`try`: the shortest chain only). `total` also counts the
 * urchins of the whole reef. `known` must be true, and SAFE only for open cells.
 */
export function find(
  level: Level,
  known: readonly Known[],
  { total = false, most = 'try' as Way } = {},
): Finding[] {
  const clues = cluesOf(level, known, total);
  const one = clues.flatMap((clue) => {
    const must = byOne(clue);
    return must ? findings(must, [clue.id], 'one') : [];
  });
  if (one.length || most === 'one') return one;
  const two: Finding[] = [];
  clues.forEach((a, n) => {
    for (const b of clues.slice(n + 1)) two.push(...findings(byTwo(a, b), [a.id, b.id], 'two'));
  });
  if (two.length || most === 'two') return two;
  let best: Finding | null = null;
  for (const cell of new Set(clues.flatMap((clue) => (clue.id < 0 ? [] : clue.hidden)))) {
    for (const as of [URCHIN, SAFE] as const) {
      const used = refute(level, known, clues, cell, as);
      if (used && (!best || used.length < best.clues.length))
        best = { cells: [cell], urchin: as === SAFE, clues: used, way: 'try' };
    }
  }
  return best ? [best] : [];
}

/** What a cell with 0 opens with it, and so on, wave after wave from `first`, which must be safe. */
export function spread(level: Level, open: (cell: number) => boolean, first: number): number[][] {
  const seen = new Set([first]);
  const waves = [[first]];
  for (;;) {
    const next: number[] = [];
    for (const i of waves[waves.length - 1] as number[]) {
      const kind = level.cells[i]?.kind;
      if (!kind || kind === 'clam' || level.counts[i]) continue;
      for (const j of level.scopes[i] as number[]) {
        if (seen.has(j) || open(j)) continue;
        seen.add(j);
        next.push(j);
      }
    }
    if (!next.length) return waves;
    waves.push(next);
  }
}

export interface Solution {
  solved: boolean;
  /** Findings by the way they were reached, in the order they were. */
  steps: { way: Way; clues: number[]; cells: number[]; urchin: boolean; choice: number }[];
  /** How many cells each opening opened. */
  floods: number[];
  known: Known[];
}

/** Solves a level as a player who never guesses, with ways up to `most`. */
export function solve(level: Level, options: { total?: boolean; most?: Way } = {}): Solution {
  const known: Known[] = level.cells.map((cell) => (cell.open ? SAFE : HIDDEN));
  const floods: number[] = [];
  const open = (cell: number) => {
    const waves = spread(level, (i) => known[i] === SAFE, cell);
    for (const i of waves.flat()) known[i] = SAFE;
    return waves.flat().length;
  };
  level.cells.forEach((cell, i) => {
    if (cell.open) open(i);
  });
  const steps: Solution['steps'] = [];
  while (known.some((k, i) => k === HIDDEN && level.cells[i]?.kind !== null)) {
    const found = find(level, known, options);
    if (!found.length) return { solved: false, steps, floods, known };
    const choice = new Set(found.flatMap((f) => f.cells)).size;
    for (const { cells, urchin, clues, way } of found) {
      const news = cells.filter((i) => known[i] === HIDDEN);
      if (!news.length) continue;
      steps.push({ way, clues, cells: news, urchin, choice });
      for (const i of news) {
        if (urchin) known[i] = URCHIN;
        else if (known[i] === HIDDEN) floods.push(open(i));
      }
      if (way !== 'one') break;
    }
  }
  return { solved: true, steps, floods, known };
}
