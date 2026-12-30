import { z } from 'zod';
import { UPGRADE_IDS, type UpgradeId } from './content.js';

export const TICK_RATE = 30;
/** A push in full, along x or y. */
export const FULL = 8;

/** What is left to do in a bay. */
export interface Sea {
  /** The pieces taken, 30 to a number; empty once all are. */
  gone: number[];
  left: number;
  dirt: number;
  /** Creatures that came back. */
  back: number;
  /** Finds and nets, a bit for each. */
  finds: number;
  nets: number;
  letter: boolean;
  done: boolean;
}

export interface Helper {
  x: number;
  y: number;
  /** The piece it is after; -1 for none, -2 on its way home. */
  to: number;
  kg: number;
  wait: number;
}

/** Why a trip ended: the clock, an empty tank, or a clean bay that the player left. */
export type Ending = 'time' | 'fuel' | 'back';

/** What a trip brought in so far. */
export interface Trip {
  no: number;
  kg: number;
  cash: number;
  cans: number;
  end: Ending | null;
}

export interface State {
  rng: number;
  tick: number;
  cash: number;
  /** All that was ever taken out of the sea. */
  kg: number;
  hull: number;
  ups: Record<UpgradeId, number>;
  bay: number;
  /** The farthest bay that is open. */
  reached: number;
  seas: Sea[];
  /** `px` and `py` are the push asked for; `stuck` the piece too large to take that it is in, or -1. */
  boat: Record<'x' | 'y' | 'vx' | 'vy' | 'px' | 'py' | 'stuck', number>;
  hold: number;
  /** Pull saved up for the next piece, in kg. */
  bank: number;
  /** 0 to 1, and the ticks left of a whirl. */
  charge: number;
  swirl: number;
  /** What is being pulled up or cut free: a find, or 100 on for a net. */
  work: number;
  worked: number;
  /** Ticks a freed creature still swims along. */
  friend: number;
  fleet: Helper[];
  /** Has been back to the raft after the last letter. */
  met: boolean;
  /** On the water, or between two trips, when all is bought. */
  phase: 'sea' | 'yard';
  /** The clock and the engine run: from the first push of a trip, until the player rests. */
  going: boolean;
  /** Ticks left of the trip, and litres in the tank. */
  left: number;
  fuel: number;
  /** Petrol cans afloat, and the ticks until the next. */
  cans: { x: number; y: number }[];
  nextCan: number;
  trip: Trip;
  away: { seconds: number; cash: number } | null;
}

export const Input = z.discriminatedUnion('act', [
  z.object({
    act: z.literal('go'),
    x: z.int().min(-FULL).max(FULL),
    y: z.int().min(-FULL).max(FULL),
  }),
  z.object({ act: z.literal('swirl') }),
  /** Stops the clock until the next push: something is being read. */
  z.object({ act: z.literal('rest') }),
  /** Leaves a clean bay before the trip is over. */
  z.object({ act: z.literal('home') }),
  /** Starts the next trip. */
  z.object({ act: z.literal('out') }),
  z.object({ act: z.literal('buy'), id: z.enum(UPGRADE_IDS) }),
  z.object({ act: z.literal('hull') }),
  z.object({ act: z.literal('sail'), bay: z.int().min(0).max(999) }),
  /** Has read what came in while away. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  /** Piece `i` was taken; by the player's boat (-1) or a small one. */
  | { kind: 'take'; i: number; by: number }
  | { kind: 'full' }
  | { kind: 'sell'; kg: number; cash: number; by: number }
  | { kind: 'swirl' }
  | { kind: 'can'; x: number; y: number }
  /** The trip is over, and all on board is sold. */
  | { kind: 'home'; why: Ending }
  | { kind: 'out' }
  | { kind: 'ready' }
  | { kind: 'return'; creature: number }
  | { kind: 'find'; find: number; x: number; y: number; cash: number }
  | { kind: 'freed'; x: number; y: number; cash: number }
  | { kind: 'letter'; letter: number }
  /** Bà Sáu, who wrote the letters, is the one on the raft. */
  | { kind: 'meet' }
  | { kind: 'open'; bay: number }
  /** The tide brings the last pieces in. */
  | { kind: 'clear'; bay: number; cash: number; rest: number[] }
  /** Ran into a piece too large to take, or (-1) into rock. */
  | { kind: 'bump'; x: number; y: number; speed: number; i: number }
  | { kind: 'bought'; id: UpgradeId; level: number }
  | { kind: 'launched'; hull: number }
  | { kind: 'sailed'; bay: number }
  | { kind: 'no' };
export type Emit = (event: Event) => void;
