/**
 * Solves a grid the way a person does, never by guessing: it proves that every level can be reasoned out,
 * says how hard that is, and finds the hints.
 */
import { bit, CELLS, candidates, count, digitsOf, PEERS, UNITS, unitsOf } from './board.js';

/** How hard a way of reasoning is, from a digit's last place in a box up to fish and wings. */
export const TIER = { box: 1, line: 2, cell: 2, locked: 3, pair: 4, triple: 5, fish: 6 } as const;

export interface Found {
  cell: number;
  digit: number;
  /** The unit where the digit has no other place; `null` when the cell has no other digit. */
  unit: number | null;
  /** The hardest reasoning it took. */
  tier: number;
}

/** The first cell that is certain by the candidates alone. */
function single(options: readonly number[]): Omit<Found, 'tier'> | null {
  for (const unit of [18, 19, 20, 21, 22, 23, 24, 25, 26, ...Array(18).keys()]) {
    let once = 0;
    let more = 0;
    for (const cell of UNITS[unit] ?? []) {
      more |= once & (options[cell] ?? 0);
      once |= options[cell] ?? 0;
    }
    const digit = digitsOf(once & ~more)[0];
    if (!digit) continue;
    const cell = UNITS[unit]?.find((c) => (options[c] ?? 0) & bit(digit));
    if (cell !== undefined) return { cell, digit, unit };
  }
  const cell = options.findIndex((set) => count(set) === 1);
  return cell < 0 ? null : { cell, digit: digitsOf(options[cell] ?? 0)[0] ?? 0, unit: null };
}

function drop(options: number[], cells: Iterable<number>, set: number): boolean {
  let changed = false;
  for (const cell of cells) {
    if (!((options[cell] ?? 0) & set)) continue;
    options[cell] = (options[cell] ?? 0) & ~set;
    changed = true;
  }
  return changed;
}

/** All places of a digit in one unit lie in another: it goes nowhere else there. */
function locked(options: number[]): boolean {
  for (const unit of UNITS)
    for (let digit = 1; digit <= 9; digit++) {
      const places = unit.filter((c) => (options[c] ?? 0) & bit(digit));
      const first = places[0];
      if (first === undefined || places.length > 3) continue;
      for (const other of unitsOf(first)) {
        const cells = UNITS[other] ?? [];
        if (cells === unit || !places.every((c) => cells.includes(c))) continue;
        const rest = cells.filter((c) => !places.includes(c));
        if (drop(options, rest, bit(digit))) return true;
      }
    }
  return false;
}

function* groups<T>(items: readonly T[], size: number, from = 0): Generator<T[]> {
  if (!size) {
    yield [];
    return;
  }
  for (let i = from; i <= items.length - size; i++)
    for (const rest of groups(items, size - 1, i + 1)) yield [items[i] as T, ...rest];
}

/** `size` cells of a unit that share `size` digits keep them for themselves, seen from the cells or from the digits. */
function subset(options: number[], size: number): boolean {
  for (const unit of UNITS) {
    const open = unit.filter((c) => options[c]);
    if (open.length <= size) continue;
    for (const cells of groups(
      open.filter((c) => count(options[c] ?? 0) <= size),
      size,
    )) {
      const set = cells.reduce((sum, c) => sum | (options[c] ?? 0), 0);
      if (count(set) !== size) continue;
      const rest = open.filter((c) => !cells.includes(c));
      if (drop(options, rest, set)) return true;
    }
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => {
      const places = open.filter((c) => (options[c] ?? 0) & bit(d)).length;
      return places > 0 && places <= size;
    });
    for (const some of groups(digits, size)) {
      const set = some.reduce((sum, d) => sum | bit(d), 0);
      const cells = open.filter((c) => (options[c] ?? 0) & set);
      if (cells.length === size && drop(options, cells, ~set)) return true;
    }
  }
  return false;
}

/** A digit whose places in `size` rows lie in as many columns (or the other way round) goes nowhere else there. */
function fish(options: number[], size: number): boolean {
  for (const [from, to] of [
    [0, 9],
    [9, 0],
  ] as const)
    for (let digit = 1; digit <= 9; digit++) {
      const lines = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((line) => {
        let places = 0;
        UNITS[from + line]?.forEach((c, i) => {
          if ((options[c] ?? 0) & bit(digit)) places |= 1 << i;
        });
        return places && count(places) <= size ? [{ line, places }] : [];
      });
      for (const some of groups(lines, size)) {
        const across = some.reduce((sum, l) => sum | l.places, 0);
        if (count(across) !== size) continue;
        const rest = digitsOf(across).flatMap((n) =>
          (UNITS[to + n - 1] ?? []).filter((_, i) => !some.some((l) => l.line === i)),
        );
        if (drop(options, rest, bit(digit))) return true;
      }
    }
  return false;
}

/** A cell of two digits with a wing on each: what both wings may hold goes nowhere that sees them both. */
function wing(options: number[]): boolean {
  for (let pivot = 0; pivot < CELLS; pivot++) {
    const own = options[pivot] ?? 0;
    if (count(own) !== 2) continue;
    const wings = (PEERS[pivot] ?? []).filter((c) => {
      const set = options[c] ?? 0;
      return count(set) === 2 && count(set & own) === 1;
    });
    for (const [a = 0, b = 0] of groups(wings, 2)) {
      const [one, two] = [options[a] ?? 0, options[b] ?? 0];
      const shared = one & two & ~own;
      if (!shared || (one | two) !== (own | shared)) continue;
      const rest = (PEERS[a] ?? []).filter((c) => c !== pivot && PEERS[b]?.includes(c));
      if (drop(options, rest, shared)) return true;
    }
  }
  return false;
}

const WAYS: readonly [tier: number, way: (options: number[]) => boolean][] = [
  [TIER.locked, locked],
  [TIER.pair, (o) => subset(o, 2)],
  [TIER.triple, (o) => subset(o, 3)],
  [TIER.fish, (o) => fish(o, 2)],
  [TIER.fish, wing],
  [TIER.fish, (o) => fish(o, 3)],
];

/** The next cell that is certain, ruling digits out in `options` as far as it takes; `null` when stuck. */
function next(options: number[], hardest: number): Found | null {
  let tier = 0;
  for (;;) {
    const found = single(options);
    if (found) {
      const own = found.unit === null ? TIER.cell : found.unit < 18 ? TIER.line : TIER.box;
      return { ...found, tier: Math.max(tier, own) };
    }
    const way = WAYS.find(([hard, rule]) => hard <= hardest && rule(options));
    if (!way) return null;
    tier = Math.max(tier, way[0]);
  }
}

/** The next cell a person could be sure of. */
export const reason = (grid: readonly number[]) => next(candidates(grid), TIER.fish);

export interface Solved {
  grid: number[];
  /** The hardest reasoning needed. */
  tier: number;
  /** How much work it is: every step by its tier. */
  work: number;
}

/** The whole way, with nothing harder than `hardest`; `null` when it is not enough. A grid it solves has no other solution. */
export function solve(given: readonly number[], hardest: number = TIER.fish): Solved | null {
  const grid = [...given];
  const options = candidates(grid);
  let tier = 0;
  let work = 0;
  for (let left = grid.filter((d) => !d).length; left > 0; left--) {
    const found = next(options, hardest);
    if (!found || found.tier > hardest) return null;
    grid[found.cell] = found.digit;
    options[found.cell] = 0;
    drop(options, PEERS[found.cell] ?? [], bit(found.digit));
    tier = Math.max(tier, found.tier);
    work += found.tier ** 2;
  }
  return { grid, tier, work };
}
