import { z } from 'zod';
import type { Spot } from './level.js';
import { LEVELS } from './levels.js';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** The houses in the order they are done, each with its levels in `levels.ts`. */
export const HOUSES = [
  { id: 'hien', name: 'Hiên nhà bà Tư' },
  { id: 'cafe', name: 'Quán cà phê vợt' },
  { id: 'may', name: 'Tiệm may Hồng' },
  { id: 'thuoc', name: 'Hiệu thuốc bắc' },
  { id: 'chungcu', name: 'Chung cư cũ' },
  { id: 'bietthu', name: 'Biệt thự bỏ hoang' },
] as const satisfies { id: keyof typeof LEVELS; name: string }[];

/** All levels, house after house. A level is known by its place here, so new ones go at the end. */
export const ALL = HOUSES.flatMap(({ id }, house) =>
  LEVELS[id].map((written, index) => ({ house, index, written })),
);

/** The most flowers a level gives, and what each hint takes off. The last one is always kept. */
export const MOST_STARS = 3;

/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;

export interface State {
  /** The level on the floor. */
  level: number;
  /** Where each of its pieces lies; `null` in the tray. */
  spots: (Spot | null)[];
  /** The pieces a hint has put down: they stay where they are. */
  fixed: number[];
  /** Flowers by level; 0 when it is not solved yet. */
  stars: number[];
  /** The level on the floor is finished. */
  done: boolean;
}

const cell = z.int().min(0).max(9);

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({
    act: z.literal('put'),
    piece: cell,
    spot: z.tuple([cell, cell, z.int().min(0).max(3)]),
  }),
  z.object({ act: z.literal('lift'), piece: cell }),
  z.object({ act: z.literal('clear') }),
  z.object({ act: z.literal('hint') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  | { kind: 'put'; piece: number }
  | { kind: 'lift'; piece: number }
  | { kind: 'clear' }
  /** A hint laid `piece` and sent `lifted` back to the tray. */
  | { kind: 'hint'; piece: number; lifted: number[] }
  /** The floor is finished; `before` is what the level had given until now. */
  | { kind: 'done'; level: number; stars: number; before: number };
