import { z } from 'zod';
import type { FoeKind, Kind, PerkId, RoomId } from './content.js';
import { MAP, PERK_IDS, ROOM_IDS, ZONES } from './content.js';

export const TICK_RATE = 10;
/** The most points one stroke may send. */
export const MOST_POINTS = 64;

const across = z
  .int()
  .min(-40)
  .max(MAP.w + 40);
const down = z
  .int()
  .min(-40)
  .max(MAP.h + 40);

export const Input = z.discriminatedUnion('act', [
  /** A stroke on the floor, as a flat list x, y, x, y... */
  z.object({
    act: z.literal('trail'),
    pts: z
      .array(
        z
          .int()
          .min(-60)
          .max(MAP.w + 60),
      )
      .min(4)
      .max(MOST_POINTS * 2)
      .refine((pts) => pts.length % 2 === 0),
  }),
  /** Sends most of the ants down this trail, or no longer. */
  z.object({ act: z.literal('focus'), trail: z.int() }),
  z.object({ act: z.literal('wipe'), trail: z.int() }),
  /** Raises the alarm under what is coming down. */
  z.object({ act: z.literal('alarm'), x: across, y: down }),
  /** The queen calls: every ant runs. */
  z.object({ act: z.literal('rally') }),
  z.object({ act: z.literal('dig'), room: z.enum(ROOM_IDS as [RoomId, ...RoomId[]]) }),
  z.object({
    act: z.literal('go'),
    zone: z
      .int()
      .min(0)
      .max(ZONES.length - 1),
  }),
  /** The queen moves house: a new nest, stronger. */
  z.object({ act: z.literal('move') }),
  z.object({ act: z.literal('perk'), perk: z.enum(PERK_IDS as [PerkId, ...PerkId[]]) }),
  /** The note on what came in while away has been read. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

export interface Trail {
  id: number;
  /** From the nest outwards: x, y, x, y... */
  pts: number[];
  /** Laid by scouts: ants are slower on it. */
  scout: boolean;
  focus: boolean;
  /** Seconds with nothing to fetch. */
  idle: number;
  /** Fading: ants on it only come home. */
  gone: boolean;
}

/** What a squad is at. */
export const OUT = 0;
export const BACK = 1;
export const HAUL = 2;
export const FIGHT = 3;
/** Knocked out, for `w` seconds. */
export const DOWN = 4;
export type Mode = typeof OUT | typeof BACK | typeof HAUL | typeof FIGHT | typeof DOWN;

/**
 * Ants that walk together: one ant in a small colony, more as it grows, so that the state stays
 * small. How many a squad has follows from its place in the list (`headcount`).
 */
export interface Squad {
  /** Trail, or 0 in the nest. */
  t: number;
  /** How far from the nest along the trail. */
  s: number;
  m: Mode;
  /** The kind it carries a bit of (`KINDS`), or -1, and what that feeds. */
  c: number;
  v: number;
  /** The food it is hauling, or 0. */
  f: number;
  /** Seconds it waits. */
  w: number;
}

export interface Morsel {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  /** Bits left and at first; 0 for a food carried whole. */
  left: number;
  of: number;
  /** The strength it takes to lift it. */
  weight: number;
  /** The strength on it now. */
  crew: number;
  /** The trail it is on its way home by, or 0, and how far it has to go. */
  t: number;
  s: number;
  /** Which of its place's trophies it is, or -1. */
  trophy: number;
}

export interface Foe {
  id: number;
  kind: FoeKind;
  /** Where in its place's list it comes from. */
  from: number;
  x: number;
  y: number;
  hp: number;
  max: number;
  /** Seconds to its next bite. */
  w: number;
  /** Seconds it still stays; it leaves at 0. */
  stay: number;
  /** Where it is going. */
  tx: number;
  ty: number;
  /** Bits it has taken. */
  loot: number;
}

export interface State {
  /** Where the random sequence is. */
  rng: number;
  /** Seconds in this place. */
  clock: number;
  /** Names for new trails, foods and foes. */
  next: number;
  food: number;
  /** Brought home by this nest. */
  run: number;
  /** For every food carried home whole, by all nests: more in a later place and a later house. */
  points: number;
  /** Food a second, smoothed, and what came in this second. */
  income: number;
  took: number;
  zone: number;
  /** How many places are open. */
  open: number;
  /** Each place's trophies already home, as bits; the last one is bit 7. */
  won: number[];
  rooms: Partial<Record<RoomId, number>>;
  trails: Trail[];
  workers: Squad[];
  soldiers: Squad[];
  /** Squads due to leave the nest. */
  door: number;
  morsels: Morsel[];
  /** Seconds to the next food, foe, stomp, honey and scouting. */
  fallIn: number;
  foeIn: number[];
  stompIn: number;
  honeyIn: number;
  scoutIn: number;
  foes: Foe[];
  /** Something about to come down, in `t` seconds. */
  stomp: { x: number; y: number; t: number; alarm: boolean } | null;
  honey: { x: number; y: number; t: number } | null;
  /** Seconds of honey frenzy and of the queen's call left, and until she can call again. */
  sweet: number;
  rally: number;
  rallyIn: number;
  /** How many of each whole food came home, ever. */
  book: Partial<Record<Kind, number>>;
  house: number;
  jelly: number;
  perks: Partial<Record<PerkId, number>>;
  away: { seconds: number; food: number } | null;
}

export type Event =
  | { kind: 'trail'; id: number; scout: boolean }
  | { kind: 'grab'; x: number; y: number; food: Kind }
  | { kind: 'bring'; food: number }
  | { kind: 'lift'; id: number }
  | { kind: 'hauled'; food: Kind; worth: number; fresh: boolean; trophy: boolean }
  | { kind: 'open'; zone: number }
  | { kind: 'feast' }
  | { kind: 'fall'; x: number; y: number }
  | { kind: 'foe'; foe: FoeKind }
  | { kind: 'bite'; x: number; y: number; foe: FoeKind }
  | { kind: 'beaten'; x: number; y: number; foe: FoeKind }
  | { kind: 'shadow' }
  | { kind: 'stomp'; x: number; y: number; hit: number; alarm: boolean }
  | { kind: 'alarm' }
  | { kind: 'honey' }
  | { kind: 'sweet'; x: number; y: number }
  | { kind: 'rally' }
  | { kind: 'dug'; room: RoomId; level: number }
  | { kind: 'went' }
  | { kind: 'moved'; jelly: number }
  | { kind: 'perk' }
  | { kind: 'no'; why: string };
export type Emit = (event: Event) => void;
