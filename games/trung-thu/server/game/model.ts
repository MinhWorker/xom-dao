/**
 * What a Match of Câu Cá Trung Thu remembers. Rules for people: RULES.md.
 *
 * The pond is an ellipse centred on (0, 0), `POND.rx` across and `POND.rz` deep (in metres,
 * x to the right, z towards the players). Everyone fishes from a jetty on the near shore. Fish
 * swim about; one that passes near a float swims up, nibbles and then bites, and the player has
 * a short window to strike. The most points when the time runs out wins.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import { z } from 'zod';
import type manifest from '../../manifest.js';

export const TICK_RATE = 20;
export const SNAPSHOT_RATE = 10;
/** Ticks before anyone may cast (3 s). */
export const COUNTDOWN_TICKS = 3 * TICK_RATE;

export const POND = { rx: 8, rz: 5.2 };
/** How far from their jetty's end a player can cast. */
export const REACH = 8.5;
/** Ticks a cast flies before the float lands (0.6 s). */
export const FLY_TICKS = 12;
/** Ticks the line takes to come in (0.8 s). */
export const REEL_TICKS = 16;
/** A fish this close to a float that nobody else's fish is at swims up to it. */
export const ATTRACT = 2.6;
/** A fish this close to its float starts to nibble. */
export const NIBBLE_AT = 0.35;
/** After this many ticks of waiting with nothing, something else may bite (8 s). */
export const JUNK_AFTER = 8 * TICK_RATE;
/** Fish in the pond at most. */
export const MAX_FISH = 9;
/** Ticks a fish that got away swims off without looking at any float (2 s). */
export const FLEE_TICKS = 2 * TICK_RATE;

/** What can bite: points, swimming speed (m/s), the window to strike (ticks) and how often it comes. */
export const KINDS = {
  gold: { name: 'Cá chép vàng', points: 5, speed: 1.7, window: 22, weight: 8 },
  carp: { name: 'Cá chép', points: 3, speed: 1.1, window: 26, weight: 27 },
  perch: { name: 'Cá rô', points: 2, speed: 1.3, window: 28, weight: 35 },
  fry: { name: 'Cá con', points: 1, speed: 1.8, window: 32, weight: 30 },
  sandal: { name: 'Dép rách', points: 0, speed: 0, window: 30, weight: 0 },
} as const;
export type Kind = keyof typeof KINDS;
export const FISH_KINDS = ['gold', 'carp', 'perch', 'fry'] as const;
export type FishKind = (typeof FISH_KINDS)[number];

/** swim: about the pond; approach: towards a float; nibble: at it; flee: got away. */
export type FishMode = 'swim' | 'approach' | 'nibble' | 'flee';

export interface Fish {
  id: number;
  kind: FishKind;
  x: number;
  z: number;
  /** Where it swims to while `swim`. */
  tx: number;
  tz: number;
  /** Heading in radians (0 is +x), for the picture. */
  dir: number;
  mode: FishMode;
  /** The seat whose float it is after, or -1. */
  of: number;
  /** Ticks left of a nibble or a flight. */
  t: number;
}

/**
 * idle: the line is in; fly: a cast is in the air; wait: the float is on the water; bite: a fish
 * has taken it, strike now; reel: the line comes in, with a catch or without.
 */
export type LinePhase = 'idle' | 'fly' | 'wait' | 'bite' | 'reel';

export interface Line {
  seat: number;
  phase: LinePhase;
  /** Where the float is (or flies to). */
  x: number;
  z: number;
  /** Ticks in this phase: counts down in fly, bite and reel, up in idle and wait. */
  t: number;
  /** The fish on or at the line, or -1. */
  fish: number;
  /** What is being reeled in (`null` for nothing), then what was last caught. */
  catch: Kind | null;
  /** The tick of the last catch and of the last fish that got away, for the picture. */
  caughtAt: number;
  missAt: number;
  points: number;
  /** Fish of each kind caught. */
  bag: Record<Kind, number>;
}

export interface State {
  /** Ticks the fishing lasts, after the countdown. */
  length: number;
  fish: Fish[];
  lines: Line[];
  nextId: number;
  /** Ticks until the next fish may come. */
  spawn: number;
}

/** One action: cast to a point on the water, or pull (strike a bite, or bring the line in). */
export const inputSchema = z.discriminatedUnion('act', [
  z.object({
    act: z.literal('cast'),
    x: z.number().min(-20).max(20),
    z: z.number().min(-20).max(20),
  }),
  z.object({ act: z.literal('pull') }),
]);
export type Input = z.infer<typeof inputSchema>;

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];

/** Where seat `seat` of `count` stands: the end of their jetty on the near shore. */
export function jettyOf(seat: number, count: number) {
  const span = count <= 1 ? 0 : Math.min(9, 3 * (count - 1));
  const x = count <= 1 ? 0 : -span / 2 + (span * seat) / (count - 1);
  return { x, z: POND.rz * Math.sqrt(Math.max(0, 1 - (x / POND.rx) ** 2)) - 0.6 };
}

/** Whether (x, z) is on the water, `margin` metres in from the bank. */
export function onWater(x: number, z: number, margin = 0) {
  return (x / (POND.rx - margin)) ** 2 + (z / (POND.rz - margin)) ** 2 < 1;
}
