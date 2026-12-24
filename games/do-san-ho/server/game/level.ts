/**
 * A level: a patch of dead reef with sea urchins under some of its cells and, under the others,
 * corals and creatures that each say how many urchins there are where they look.
 */
import { apart, type Hex, STEPS } from './hex.js';

/**
 * What a safe cell holds: `coral` counts its neighbours; `octopus` too, and its urchins sit side by side in
 * one row; `star` too, and they do not; `jelly` counts two steps around; `crab` its whole row, `fish` all
 * that is ahead of it; `clam` says nothing.
 */
export type Kind = 'coral' | 'octopus' | 'star' | 'jelly' | 'crab' | 'fish' | 'clam';

export interface Cell extends Hex {
  /** `null` for an urchin. */
  kind: Kind | null;
  /** Where a fish looks: an index of `STEPS`. */
  way: number;
  /** Open from the start. */
  open: boolean;
}

export interface Level {
  cells: Cell[];
  /** The cells each cell counts; none for urchins and clams. */
  scopes: number[][];
  /** How many urchins are in its scope. */
  counts: number[];
  /** Each cell's neighbours, -1 where the reef ends. */
  around: number[][];
  urchins: number;
}

const LETTERS: Record<string, Kind> = {
  o: 'coral',
  b: 'octopus',
  s: 'star',
  j: 'jelly',
  c: 'crab',
  x: 'clam',
};
/** A fish is written as the way it looks. */
const FISH = 'uvwyzt';

const isFish = (letter: string) => FISH.includes(letter);

/**
 * Reads a level from its rows, split by `/`: `.` no reef, `*` an urchin, else a letter of `LETTERS` or
 * `FISH`, a capital for a cell that is open from the start.
 */
export function readLevel(written: string): Level {
  const cells: Cell[] = [];
  written.split('/').forEach((row, y) => {
    [...row].forEach((c, col) => {
      if (c === '.') return;
      const letter = c.toLowerCase();
      const kind = c === '*' ? null : isFish(letter) ? 'fish' : LETTERS[letter];
      if (kind === undefined) throw new Error(`"${c}" is no cell`);
      cells.push({
        x: col * 2 + (y % 2),
        y,
        kind,
        way: Math.max(0, FISH.indexOf(letter)),
        open: c !== letter,
      });
    });
  });
  return levelOf(cells);
}

export function writeLevel(cells: readonly Cell[]): string {
  const rows: string[][] = [];
  for (const { x, y, kind, way, open } of cells) {
    while (rows.length <= y) rows.push([]);
    const row = rows[y] as string[];
    const col = (x - (y % 2)) / 2;
    while (row.length <= col) row.push('.');
    const letter =
      kind === null
        ? '*'
        : kind === 'fish'
          ? (FISH[way] as string)
          : (Object.keys(LETTERS).find((l) => LETTERS[l] === kind) as string);
    row[col] = open ? letter.toUpperCase() : letter;
  }
  return rows.map((row) => row.join('')).join('/');
}

export function levelOf(cells: Cell[]): Level {
  const at = new Map(cells.map(({ x, y }, i) => [`${x},${y}`, i]));
  const around = cells.map(({ x, y }) =>
    STEPS.map((step) => at.get(`${x + step.x},${y + step.y}`) ?? -1),
  );
  const scopes = cells.map((cell, i) => scopeOf(cells, around, i, cell));
  return {
    cells,
    around,
    scopes,
    counts: scopes.map((scope) => scope.filter((i) => cells[i]?.kind === null).length),
    urchins: cells.filter((cell) => cell.kind === null).length,
  };
}

function scopeOf(cells: Cell[], around: number[][], i: number, cell: Cell): number[] {
  const all = (test: (other: Cell) => boolean) =>
    cells.flatMap((other, j) => (j !== i && test(other) ? [j] : []));
  switch (cell.kind) {
    case 'coral':
    case 'octopus':
    case 'star':
      return (around[i] ?? []).filter((j) => j >= 0);
    case 'jelly':
      return all((other) => apart(other, cell) <= 2);
    case 'crab':
      return all((other) => other.y === cell.y);
    case 'fish': {
      const step = STEPS[cell.way] as Hex;
      return all((other) => {
        const n = apart(other, cell);
        return other.x === cell.x + step.x * n && other.y === cell.y + step.y * n;
      });
    }
    default:
      return [];
  }
}

/** Whether urchins on these of the six sides sit side by side in one row. */
export function inOneRow(sides: readonly boolean[]): boolean {
  let ends = 0;
  for (let i = 0; i < 6; i++) if (sides[i] && !sides[(i + 1) % 6]) ends++;
  return ends <= 1;
}
