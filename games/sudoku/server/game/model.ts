import { z } from 'zod';
import { LEVELS } from './levels.js';

/** Inputs are read, and the clock counts, this often a second. */
export const TICK_RATE = 30;

/** The grades from the easiest on, each with its levels in `levels.ts`. A star is worth more in a harder one. */
export const GRADES = [
  { id: 'de', name: 'Dễ', worth: 1 },
  { id: 'vua', name: 'Vừa', worth: 2 },
  { id: 'kho', name: 'Khó', worth: 3 },
  { id: 'rat-kho', name: 'Rất khó', worth: 4 },
  { id: 'cao-thu', name: 'Cao thủ', worth: 5 },
] as const satisfies { id: keyof typeof LEVELS; name: string; worth: number }[];

/** All levels, grade after grade. A level is known by its place here, so new ones go at the end. */
export const ALL = GRADES.flatMap(({ id }, grade) =>
  LEVELS[id].map((written, index) => ({ grade, index, written })),
);

/** The most stars a level gives. Each hint takes one off, but the last is always kept. */
export const MOST_STARS = 3;
/** This many levels left unfinished keep what was written on them. */
export const DRAFTS = 8;
/** This many steps can be taken back. */
export const UNDOS = 120;

/** What is on one level's grid. */
export interface Sheet {
  /** The digits written in, 0 for none; the givens are not among them. */
  marks: number[];
  /** The pencilled digits of each cell, a bit each. */
  notes: number[];
  /** The cells a hint has filled. */
  hinted: number[];
  hints: number;
  /** Ticks spent on it. */
  ticks: number;
}

/** A cell as it was before a step. */
export type Before = [cell: number, mark: number, notes: number];

export interface State extends Sheet {
  level: number;
  done: boolean;
  /** The last steps, newest last. */
  undo: Before[][];
  /** Stars by level; 0 when it is not solved yet. */
  stars: number[];
  /** The fewest ticks each level was solved in; 0 when it is not. */
  best: number[];
  /** Levels left unfinished, the last left at the end. */
  drafts: [level: number, sheet: Sheet][];
}

const cell = z.int().min(0).max(80);
const digit = z.int().min(1).max(9);

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  /** Writes a digit, or takes it back when it is there. */
  z.object({ act: z.literal('write'), cell, digit }),
  /** Pencils a digit in, or rubs it out. */
  z.object({ act: z.literal('note'), cell, digit }),
  z.object({ act: z.literal('erase'), cell }),
  /** Pencils in all that each empty cell could hold. */
  z.object({ act: z.literal('pencil') }),
  z.object({ act: z.literal('undo') }),
  z.object({ act: z.literal('hint') }),
  z.object({ act: z.literal('restart') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  /** `full` are the units this digit has completed. */
  | { kind: 'write'; cell: number; digit: number; full: number[] }
  | { kind: 'note' | 'erase' | 'pencil' | 'undo' }
  /** A hint wrote `digit`: `unit` has no other place for it, or (`null`) the cell takes no other. */
  | { kind: 'hint'; cell: number; digit: number; unit: number | null; full: number[] }
  /** A hint rubbed out a digit that was wrong. */
  | { kind: 'wrong'; cell: number; digit: number }
  /** Solved; `before` and `best` are the stars and the time (0: none) the level had until now. */
  | { kind: 'done'; stars: number; before: number; best: number };
