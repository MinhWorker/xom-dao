import { z } from 'zod';
import { FIELDS } from './data.js';
import { DIRS, type Dir, type Herd, type Swipe } from './herd.js';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** The places of the village in the order they are opened, each with its fields in `data.ts`. */
export const PLACES = [
  { id: 'lang', name: 'Ruộng đầu làng' },
  { id: 'nghe', name: 'Bãi nghé con' },
  { id: 'rom', name: 'Sân phơi rơm' },
  { id: 'muong', name: 'Bờ mương' },
  { id: 'li', name: 'Đồi trâu lì' },
  { id: 'vit', name: 'Đầm vịt' },
] as const satisfies { id: keyof typeof FIELDS; name: string }[];

/** All levels, place after place. A level is known by its position here, so new ones go at the end. */
export const ALL = PLACES.flatMap(({ id }, place) =>
  FIELDS[id].map((written, index) => ({ place, index, written })),
);

/** The most bells a level gives. */
export const MOST_BELLS = 3;
/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;
/** Swipes that can be taken back; a level needs far fewer. */
export const MOST_MOVES = 400;

export interface State {
  level: number;
  herd: Herd;
  /** The swipes made so far, those taken back left out. */
  moves: string;
  /** Hints seen on this try. */
  hints: number;
  /** The best bells by level; 0 when it is not solved yet. */
  bells: number[];
  done: boolean;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({ act: z.literal('swipe'), dir: z.enum(DIRS) }),
  z.object({ act: z.literal('undo') }),
  z.object({ act: z.literal('again') }),
  /** The client shows the next swipe by itself; this only counts it. */
  z.object({ act: z.literal('hint') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  | { kind: 'swipe'; dir: Dir; swipe: Swipe }
  | { kind: 'undo' }
  | { kind: 'again' }
  | { kind: 'hint' }
  /** Everyone is home; `before` is what the level had given until now. */
  | { kind: 'done'; bells: number; before: number };
