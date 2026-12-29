import { z } from 'zod';
import { WRITTEN } from './data.js';
import type { World } from './physics.js';

export const TICK_RATE = 60;

/** The way of the wedding procession, each place with its levels in `data.ts`. */
export const PLACES = [
  { id: 'dong', name: 'Đồng lúa' },
  { id: 'lo', name: 'Lò gốm' },
  { id: 'ben', name: 'Bến sông' },
  { id: 'doi', name: 'Đồi diều' },
  { id: 'rap', name: 'Rạp cưới' },
] as const satisfies { id: keyof typeof WRITTEN; name: string }[];

/** A level as `data.ts` keeps it: `par` is the fewest fruit it can be won with, `way` shots that win it. */
export interface Written {
  /** `readLevel` in `levels.ts` says how to read it. */
  written: string;
  par: number;
  /** For each fruit the pull (cm) and the tick after it at which its trick goes off; 0 for never. */
  way: [x: number, y: number, trick: number][];
}

/** All levels, place after place. A level is known by its position here, so new ones go at the end. */
export const ALL = PLACES.flatMap(({ id }, place) =>
  WRITTEN[id].map((level, index) => ({ place, index, ...level })),
);

/** What a level can be stamped for, as bits: every rat out, with few enough fruit, and with the gold jar broken. */
export const SEALS = { rats: 1, thrift: 2, jar: 4 } as const;
export const MOST_SEALS = 3;
/** This many unsolved levels are open at once, so that a hard one stops nobody. */
export const OPEN = 3;

/** The sling: where a fruit sits in it, and how far it can be pulled (cm). */
export const SLING = { x: 0, y: 2.3 };
export const PULL = { least: 25, most: 130 };
/** The speed of a full pull (m/s). */
export const SPEED = 20;

/** Ticks before the next fruit can be shot after one has hit something. */
export const RELOAD = 55;
/** Ticks a fruit lies about after its first hit. */
export const ROT = 270;
/** Ticks until the end is called: at the latest, and at the earliest once the last rat is out. */
export const LONGEST_WAIT = 420;
export const WIN_WAIT = 130;
/** How far a jackfruit and a box of firecrackers reach. */
export const BLAST = { mit: 3.6, x: 2.9 } as const;

export interface State extends World {
  level: number;
  /** `aim`: the next fruit is in the sling. `fly`: one is on its way. */
  phase: 'aim' | 'fly' | 'won' | 'lost';
  /** The number the next body gets. */
  next: number;
  /** Fruit shot so far. */
  shot: number;
  /** The fruit a tap works on: its body, whether its trick is spent, ticks since it first hit (-1: still flying). */
  live: { id: number; spent: boolean; since: number } | null;
  /** Fruit lying about: a body and the ticks it has left. */
  rotting: { id: number; left: number }[];
  /** Fuses burning: a box of firecrackers or a jackfruit, and the ticks left. */
  fuses: { id: number; left: number }[];
  /** Ticks since there was nothing left to shoot, or nobody to shoot at. */
  wait: number;
  jar: boolean;
  /** The seals of each level, and how often each was lost since it was last won. */
  seals: number[];
  lost: number[];
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
  z.object({ act: z.literal('again') }),
  /** Lets go of the sling: how far it was pulled from its rest, in cm. */
  z.object({
    act: z.literal('shoot'),
    x: z.int().min(-200).max(200),
    y: z.int().min(-200).max(200),
  }),
  /** The trick of the fruit in the air. */
  z.object({ act: z.literal('trick') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  | { kind: 'again' }
  | { kind: 'shoot'; id: number }
  | { kind: 'trick'; id: number; fruit: string; x: number; y: number }
  /** Something was hit hard enough to hear: `hurt` when it lost some of its strength. */
  | { kind: 'hit'; id: number; what: string; force: number; hurt: boolean; x: number; y: number }
  | {
      kind: 'gone';
      id: number;
      what: string;
      why: 'broken' | 'water' | 'rot' | 'away';
      x: number;
      y: number;
      a: number;
      vx: number;
      vy: number;
    }
  | { kind: 'blast'; what: string; x: number; y: number; reach: number }
  | { kind: 'ready' }
  | { kind: 'won'; seals: number; before: number }
  | { kind: 'lost' };
