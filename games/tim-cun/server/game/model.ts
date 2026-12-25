import { z } from 'zod';
import { YARDS } from './data.js';
import { DIRS, type Dir, type Step, type Yard } from './yard.js';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** The places in the order they are opened, each with its yards in `data.ts`. */
export const PLACES = [
  { id: 'hem', name: 'Con hẻm nhỏ' },
  { id: 'kenh', name: 'Bờ kênh' },
  { id: 'kho', name: 'Nhà kho cũ' },
  { id: 'cang', name: 'Bến cảng' },
  { id: 'cho', name: 'Chợ đêm' },
] as const satisfies { id: keyof typeof YARDS; name: string }[];

/** All levels, place after place. A level is known by its position here, so new ones go at the end. */
export const ALL = PLACES.flatMap(({ id }, place) =>
  YARDS[id].map((written, index) => ({ place, index, written })),
);

/** The most bones a level gives. */
export const MOST_BONES = 3;
/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;
/** Steps kept to be taken back; a level needs far fewer. */
export const MOST_MOVES = 3000;

export interface State {
  level: number;
  yard: Yard;
  /** The steps made so far, those taken back left out: capitals are pushes. */
  moves: string;
  /** Hints seen on this try. */
  hints: number;
  /** The best bones by level; 0 when it is not solved yet. */
  bones: number[];
  done: boolean;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({ act: z.literal('step'), dir: z.enum(DIRS) }),
  /** Walks to a cell without pushing anything. */
  z.object({ act: z.literal('walk'), to: z.int().min(0).max(999) }),
  /** Takes back the last push and the steps since. */
  z.object({ act: z.literal('undo') }),
  z.object({ act: z.literal('again') }),
  /** The client shows the next push by itself; this only counts it. */
  z.object({ act: z.literal('hint') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  | { kind: 'step'; dir: Dir; step: Step }
  | { kind: 'undo' }
  | { kind: 'again' }
  | { kind: 'hint' }
  /** Every puppy is found; `before` is what the level had given until now. */
  | { kind: 'done'; bones: number; before: number };
