import type { Seeded } from '@xomdao/solo';
import { z } from 'zod';
import { RELIC_IDS, type RelicId, UPGRADE_IDS, type UpgradeId } from './content.js';

export const TICK_RATE = 30;
/** Where a shell is, is kept in sixteenths of a unit, so that a state is short. */
export const FINE = 16;
/** Nights from the 23rd of the last lunar month; the one after them is Giao thừa. */
export const NIGHTS = 7;

/** A shell hanging in the sky. */
export interface Shell {
  id: number;
  /** Its place in `KINDS`. */
  k: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks until it bursts, a spark's way to it included; 0 while nothing is to light it. */
  fuse: number;
  /** The kind of fire that lights it, or -1 for the player's own. */
  by: number;
  /** 1 while it is damp, when a spark only dries it; 2 once dried. */
  wet: number;
  gold: boolean;
  /** Ticks in which nothing lights it. */
  safe: number;
  /** The next shell on its string, or 0. */
  next: number;
  /** Has burst once and will again. */
  twice: boolean;
}

/** Sparks flying from one point, or a ring of pressure (`fire.ts`). */
export interface Fire {
  x: number;
  y: number;
  /** Ticks. */
  life: number;
  /** Sparks; 0 for a ring. */
  n: number;
  /** The first spark's direction, in 1/1024. */
  dx: number;
  dy: number;
  /** Radians the sparks are spread over around that direction; 0 for a full circle. */
  arc: number;
  /** How far they get, and how far they have fallen by the end. */
  far: number;
  fall: number;
  /** Each spark ends in a small burst of this radius. */
  pop: number;
  /** The kind whose shell it came from, or -1. */
  k: number;
}

/** A shot on its way up. */
export interface Flight {
  x: number;
  y: number;
  /** Ticks left and in all. */
  t: number;
  of: number;
  main: boolean;
}

/** How the last night went. */
export interface Report {
  eve: boolean;
  booms: number;
  cash: number;
  chain: number;
  /** Nothing was left in the sky. */
  swept: boolean;
  /** Giao thừa's goal was reached. */
  met: boolean;
}

export type Phase = 'shop' | 'ready' | 'fire' | 'pick';

export interface State extends Seeded {
  phase: Phase;
  year: number;
  /** 0 to `NIGHTS`; `NIGHTS` is Giao thừa. */
  night: number;
  place: number;
  /** In thousands of đồng. */
  cash: number;
  /** Shells set off in all. */
  booms: number;
  /** The longest chain so far. */
  best: number;
  ups: Partial<Record<UpgradeId, number>>;
  relics: RelicId[];
  /** Mixes seen, by their place in `MIXES`. */
  found: number[];
  offer: RelicId[];
  last: Report | null;

  tall: boolean;
  /** How the sky is laid out tonight: its place in `FORMATIONS`. */
  form: number;
  shells: Shell[];
  /** Ticks until the last spark in the sky is out. */
  burning: number;
  flights: Flight[];
  nextId: number;
  /** Extra lights left. */
  lights: number;
  chain: number;
  /** The longest chain, the shells set off and the money of the night. */
  top: number;
  count: number;
  earned: number;
  /** Ticks with nothing burning. */
  quiet: number;
  /** Ticks left until midnight on Giao thừa. */
  clock: number;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('night'), tall: z.boolean() }),
  z.object({
    act: z.literal('fire'),
    x: z.int().min(-9999).max(9999),
    y: z.int().min(-9999).max(9999),
  }),
  z.object({ act: z.literal('buy'), id: z.enum(UPGRADE_IDS) }),
  z.object({ act: z.literal('pick'), id: z.enum(RELIC_IDS) }),
  z.object({ act: z.literal('end') }),
]);
export type Input = z.infer<typeof Input>;

/** What happened in a tick, for the client's pictures and sounds. */
export type Event =
  | { kind: 'night' }
  | { kind: 'shot'; x: number; y: number; main: boolean; ticks: number }
  | { kind: 'spark'; fire: Fire }
  | {
      kind: 'burst';
      x: number;
      y: number;
      k: number;
      mix: number;
      gold: boolean;
      chain: number;
      cash: number;
    }
  | { kind: 'dried'; x: number; y: number }
  | { kind: 'found'; mix: number }
  | { kind: 'light' }
  | { kind: 'broke'; chain: number }
  | { kind: 'swept' }
  | { kind: 'midnight'; met: boolean }
  | { kind: 'over' }
  | { kind: 'bought'; id: UpgradeId }
  | { kind: 'picked'; id: RelicId }
  | { kind: 'no' };
