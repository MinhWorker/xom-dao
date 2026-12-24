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

/** One of the player's own drones: fire that touches it goes for a ride. */
export interface Drone {
  id: number;
  /** As a shell's, in sixteenths. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks until the fire on its way gets to it, or 0. */
  fuse: number;
  /** Ticks it still carries fire, or 0. */
  left: number;
  /** The kind of fire it carries. */
  by: number;
}

/** One drone of the dragon's body; the first is its head. */
export interface Joint {
  hp: number;
  /** The kind of the shell it has swallowed, or -1. */
  ate: number;
  gold: boolean;
  /** Ticks behind the head on its path. */
  lag: number;
  /** Ticks until the next hit gets to it, or 0, and the kind of fire. */
  fuse: number;
  by: number;
  /** Ticks in which nothing hurts it. */
  safe: number;
}

/** The dragon of drones (`dragon.ts`). */
export interface Dragon {
  /** How big it is, and how fast: it fills the sky of a big place as well as a small one's. */
  size: number;
  body: Joint[];
  /** Its path, x and y by turns, a point a tick: behind the head as long as the body, ahead `AHEAD`. */
  path: number[];
  /** Which way the path goes on, in 1/1024. */
  hx: number;
  hy: number;
  /** Where the path is heading, and for how many ticks still. */
  tx: number;
  ty: number;
  hunt: number;
  /** Ticks until it can swallow again, and until it blows water. */
  chew: number;
  spit: number;
  /** Drones knocked out of it, and how many bring it down. */
  down: number;
  need: number;
  /** Beaten: it comes apart from the tail. */
  falls: boolean;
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
  /** Parts picked up, and the dragon if one came. */
  parts: number;
  dragon: { down: number; need: number; beaten: boolean } | null;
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
  /** Parts of the dragon's drones, to build one's own from. */
  parts: number;
  /** Dragons brought down. */
  slain: number;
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
  drones: Drone[];
  dragon: Dragon | null;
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
  /** Parts picked up tonight, and how the night's dragon ended. */
  scrap: number;
  fight: Report['dragon'];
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
      /** It went off inside the dragon. */
      belly: boolean;
    }
  | { kind: 'dried'; x: number; y: number }
  | { kind: 'found'; mix: number }
  | { kind: 'light' }
  | { kind: 'broke'; chain: number }
  | { kind: 'swept' }
  /** A drone of the player's caught fire, or dropped some, or hung a new shell. */
  | { kind: 'carry'; x: number; y: number }
  | { kind: 'hung'; x: number; y: number }
  /** The dragon swallowed a shell, blew water, was hit, lost a drone, began to fall, was gone. */
  | { kind: 'ate'; x: number; y: number; k: number }
  | { kind: 'spit'; x: number; y: number; dx: number; dy: number; size: number }
  | { kind: 'hit'; x: number; y: number }
  | { kind: 'down'; x: number; y: number; parts: number }
  | { kind: 'beaten'; x: number; y: number }
  | { kind: 'slain'; parts: number; cash: number }
  | { kind: 'midnight'; met: boolean }
  | { kind: 'over' }
  | { kind: 'bought'; id: UpgradeId }
  | { kind: 'picked'; id: RelicId }
  | { kind: 'no' };
