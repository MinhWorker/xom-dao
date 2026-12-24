import { z } from 'zod';
import {
  FILL_IDS,
  PERK_IDS,
  type PerkId,
  PLACES,
  type RegularId,
  UPGRADE_IDS,
  type UpgradeId,
  type Wish,
} from './content.js';

export const TICK_RATE = 10;

export interface Shop {
  /** Counters: each makes one sandwich a round. */
  level: number;
  /** Hands hired, in order: at the coals, at the board, at the wrapping. */
  crew: number;
  /** 1: a belt; 2: robots. */
  line: number;
  /** How far the round is, 0 to 1; each third is one hand's work. */
  done: number;
  /** The sandwich sold here, a mask over `FILL_IDS`. */
  menu: number;
}

export interface Guest {
  id: number;
  who: RegularId;
  wishes: Wish[];
  /** Which of the lines in `asks` they say. */
  line: number;
  left: number;
  wait: number;
}

/** What the shops did while the player was away, until read. */
export interface Away {
  seconds: number;
  cash: number;
}

export type RushKind = 'dong' | 'tay';

export interface State {
  rng: number;
  cash: number;
  /** Earned since the last franchising, and ever. */
  run: number;
  all: number;
  /** The open shops, in the order of `PLACES`. */
  shops: Shop[];
  /** Fillings owned, as a mask. */
  fills: number;
  /** Recipes found, by their place in `COMBOS`, in the order found. */
  book: number[];
  /** Fillings of recipes not found that regulars have told of, as masks by recipe. */
  hints: Record<string, number>;
  /** The last sandwiches tasted, newest last. */
  tried: number[];
  ups: Partial<Record<UpgradeId, number>>;
  hearts: Partial<Record<RegularId, number>>;
  guest: Guest | null;
  /** Seconds to the next regular, and who the last one was. */
  nextGuest: number;
  last: RegularId | null;
  serial: number;
  /** Seconds the loudspeaker van is still in sight; 0 when it is not. */
  van: number;
  nextVan: number;
  rush: { kind: RushKind; left: number } | null;
  /** Taps that may still count this second. */
  breath: number;
  goal: number;
  counts: Record<string, number>;
  /** Marks to spend, and ever got. */
  marks: number;
  allMarks: number;
  perks: Partial<Record<PerkId, number>>;
  /** What the hired manager and chef may do unasked. */
  auto: { tu: boolean; bep: boolean };
  clock: number;
  away: Away | null;
}

const place = z
  .int()
  .min(0)
  .max(PLACES.length - 1);
const mask = z
  .int()
  .min(1)
  .max(2 ** FILL_IDS.length - 1);

export const Input = z.discriminatedUnion('act', [
  /** Lends a hand at a shop. */
  z.object({ act: z.literal('tap'), place }),
  /** Opens this many more counters, or as many as the money allows. */
  z.object({ act: z.literal('level'), place, count: z.int().min(1).max(1000) }),
  z.object({ act: z.literal('crew'), place }),
  z.object({ act: z.literal('line'), place }),
  /** Opens the next place. */
  z.object({ act: z.literal('open') }),
  z.object({ act: z.literal('fill'), id: z.enum(FILL_IDS) }),
  /** Tastes a sandwich, which may turn out to be a secret recipe. */
  z.object({ act: z.literal('taste'), menu: mask }),
  /** Sells a sandwich at a place from now on. */
  z.object({ act: z.literal('menu'), place, menu: mask }),
  z.object({ act: z.literal('serve'), guest: z.int(), menu: mask }),
  z.object({ act: z.literal('van') }),
  z.object({ act: z.literal('upgrade'), id: z.enum(UPGRADE_IDS) }),
  z.object({ act: z.literal('goal') }),
  z.object({ act: z.literal('franchise') }),
  z.object({ act: z.literal('perk'), id: z.enum(PERK_IDS) }),
  z.object({ act: z.literal('auto'), id: z.enum(['tu', 'bep']), on: z.boolean() }),
  /** Has read what happened while away. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'tap'; place: number; step: number }
  | { kind: 'sold'; place: number; cash: number }
  | { kind: 'bought'; what: 'level' | 'fill' | 'upgrade' | 'perk' }
  | { kind: 'mark'; place: number; level: number }
  | { kind: 'hired'; place: number; crew: number }
  | { kind: 'line'; place: number; line: number }
  | { kind: 'opened'; place: number }
  /** A sandwich was tasted: recipes found by it, and whether one more filling would make another. */
  | { kind: 'tasted'; menu: number; found: number[]; near: 'no' | 'have' | 'lack' }
  | { kind: 'menu'; place: number }
  | { kind: 'guest'; who: RegularId }
  | { kind: 'served'; who: RegularId; cash: number; good: boolean; heart: number }
  | { kind: 'hint'; combo: number; fill: number }
  | { kind: 'gone'; who: RegularId }
  | { kind: 'van' }
  | { kind: 'rush'; what: RushKind | 'sop'; cash: number }
  | { kind: 'goal'; cash: number }
  | { kind: 'franchise'; marks: number }
  | { kind: 'no'; why: string };
export type Emit = (event: Event) => void;
