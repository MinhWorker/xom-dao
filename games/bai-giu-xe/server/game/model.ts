import { z } from 'zod';
import { LEVELS } from './data.js';
import { DIRS, type Drive, type Move, type No, type Parked } from './lot.js';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** The lots in the order they are opened, each with its levels in `data.ts`. */
export const PLACES = [
  { id: 'cho', name: 'Chợ xóm' },
  { id: 'truong', name: 'Cổng trường' },
  { id: 'pho', name: 'Phố cổ' },
  { id: 'rap', name: 'Rạp chiếu bóng' },
  { id: 'vua', name: 'Chợ đầu mối' },
  { id: 'hoi', name: 'Đêm hội chợ' },
] as const satisfies { id: keyof typeof LEVELS; name: string }[];

/** All levels, place after place. A level is known by its position here, so new ones go at the end. */
export const ALL = PLACES.flatMap(({ id }, place) =>
  LEVELS[id].map((written, index) => ({ place, index, written })),
);

/** What a level gives a helmet for, by its bit in `State.helmets`. */
export const GOALS = { empty: 1, moves: 2, chain: 4 } as const;
export const MOST_HELMETS = 3;
/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;
/** Moves in one try; a level needs far fewer. */
export const MOST_MOVES = 300;

export interface State {
  level: number;
  parked: Parked;
  /** The moves made so far, those taken back left out, as in `data.ts`. */
  moves: string;
  /** The longest chain of this try. */
  chain: number;
  /** A hint was seen in this try: it gives no more than the first helmet. */
  hinted: boolean;
  /** By level, the `GOALS` reached so far; 0 when it is not solved yet. */
  helmets: number[];
  done: boolean;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({
    act: z.literal('drive'),
    vehicle: z.int().min(0).max(25),
    dir: z.enum(DIRS),
  }),
  z.object({ act: z.literal('undo') }),
  z.object({ act: z.literal('again') }),
  /** The client shows the next move by itself; this only notes it. */
  z.object({ act: z.literal('hint') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  | { kind: 'drive'; drive: Drive }
  | { kind: 'no'; move: Move; why: No }
  | { kind: 'undo' }
  | { kind: 'again' }
  | { kind: 'hint' }
  /** The lot is empty: the goals reached now, and those the level had given before. */
  | { kind: 'done'; got: number; before: number };
