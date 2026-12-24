import { z } from 'zod';
import { LEVELS } from './levels.js';
import type { Way } from './logic.js';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** The waters from the shore down, each with its levels in `levels.ts`. */
export const ZONES = [
  { id: 'bai', name: 'Bãi Cạn' },
  { id: 'cua', name: 'Vũng Cua' },
  { id: 'sua', name: 'Đồng Sứa' },
  { id: 'ca', name: 'Luồng Cá' },
  { id: 'hang', name: 'Hang Bạch Tuộc' },
  { id: 'vuc', name: 'Vực Thẳm' },
] as const satisfies { id: keyof typeof LEVELS; name: string }[];

/** All levels, water after water. A level is known by its place here, so new ones go at the end. */
export const ALL = ZONES.flatMap(({ id }, zone) =>
  LEVELS[id].map((written, index) => ({ zone, index, written })),
);

/** The most pearls a level gives, and what each mistake or hint takes off. The last one is always kept. */
export const MOST_PEARLS = 3;

/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;

export const CLOSED = 0;
export const SHOWN = 1;
export const MARKED = 2;
/** An urchin somebody stepped on. */
export const HIT = 3;

export interface Hint {
  cells: number[];
  urchin: boolean;
  /** The creatures that tell; -1 is the number of urchins in the whole reef. */
  clues: number[];
  way: Way;
}

export interface State {
  level: number;
  /** `CLOSED`, `SHOWN`, `MARKED` or `HIT` for each cell. */
  cells: number[];
  /** Mistakes and hints so far. */
  lost: number;
  /** The hint on show, until it has been followed. */
  hint: Hint | null;
  /** Pearls by level; 0 when it is not solved yet. */
  pearls: number[];
  done: boolean;
}

const cell = z.int().min(0).max(199);

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  /** Opens a cell; on an open one, all around it that is not marked, once its urchins are. */
  z.object({ act: z.literal('dig'), cell }),
  z.object({ act: z.literal('mark'), cell }),
  z.object({ act: z.literal('hint') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  /** Cells that opened, wave after wave. */
  | { kind: 'bloom'; waves: number[][] }
  | { kind: 'mark'; cell: number; on: boolean }
  | { kind: 'hit'; cells: number[] }
  | { kind: 'hint' }
  /** The reef is alive; `before` is what the level had given until now. */
  | { kind: 'done'; level: number; pearls: number; before: number };
