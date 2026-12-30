import { z } from 'zod';
import type { LandId, NodeId, PerkId, TowerId } from './content.js';
import {
  ARM_IDS,
  type ArmId,
  BUILD_IDS,
  type BuildId,
  type Harm,
  NODE_IDS,
  PERK_IDS,
} from './content.js';

export const TICK_RATE = 30;
/** The field in cells: the city is on the left, foes come out of the dark on the right. */
export const W = 26;
export const H = 12;
/** The face of the city wall, and where the bow stands. */
export const WALL = 3;
export const BOW = { x: 1.5, y: H / 2 };
/** Columns that can be built on: from, up to. */
export const PLOT = { from: 4, to: 22 } as const;
/** Aims are sent in this many parts of a cell. */
export const FINE = 8;

export interface Land {
  at: number;
  kind: LandId;
  /** Of a rampart; ticks a trench still burns (above 0) or is empty (below). */
  hp: number;
}

export interface Tower {
  at: number;
  kind: TowerId;
  lv: number;
  hp: number;
  /** Ticks until its next shot, and until it works again. */
  cd: number;
  jam: number;
}

export interface FoeState {
  id: number;
  /** Its place in `FOES`. */
  k: number;
  x: number;
  y: number;
  hp: number;
  /** Which side of its way it keeps to, -1 to 1. */
  o: number;
  /** Ticks left of being slowed, stunned and on fire, and what the fire does each second. */
  slow: number;
  stun: number;
  burn: number;
  hot: number;
  /** Ticks until its next bite and its next trick; ticks left of a dash. */
  cd: number;
  t: number;
  dash: number;
}

export interface Bolt {
  x: number;
  y: number;
  /** Cells a tick. */
  dx: number;
  dy: number;
  dmg: number;
  /** Foes it still goes through, and those it has. */
  left: number;
  hit: number[];
  gold: boolean;
}

/** A stone in the air. */
export interface Lob {
  x: number;
  y: number;
  t: number;
  dmg: number;
  r: number;
}

export interface Elephant {
  x: number;
  y: number;
  dmg: number;
  hit: number[];
}

export interface State {
  rng: number;
  tick: number;
  phase: 'day' | 'night';
  /** The night to hold now; the last one held in this life, and ever. */
  night: number;
  held: number;
  best: number;
  /** How much of night `best + 1` was cleared at most, 0 to 99. */
  part: number;
  cash: number;
  ups: Record<NodeId, number>;
  perks: Record<PerkId, number>;
  claws: number;
  /** All claws ever had, and how often the city was built again. */
  clawed: number;
  lives: number;
  arm: ArmId;
  aim: { x: number; y: number };
  /** Ticks since the player last aimed. */
  idle: number;
  cd: number;
  /** 0 to 1, and the ticks left of the storm of bolts. */
  charge: number;
  storm: number;
  hp: number;
  /** Of this night: ticks, foes that have come, been slain, and what they left. */
  clock: number;
  come: number;
  slain: number;
  loot: number;
  fast: boolean;
  /** Goes into the next night by itself. */
  onward: boolean;
  /** What the last night held brought, which is what the city earns while the player is away. */
  wage: number;
  lands: Land[];
  towers: Tower[];
  foes: FoeState[];
  bolts: Bolt[];
  lobs: Lob[];
  herd: Elephant[];
  nextId: number;
  /** A bit for each kind of foe met. */
  met: number;
  away: { seconds: number; cash: number } | null;
}

const cell = z
  .int()
  .min(0)
  .max(W * H - 1);
export const Input = z.discriminatedUnion('act', [
  z.object({
    act: z.literal('aim'),
    x: z
      .int()
      .min(0)
      .max(W * FINE),
    y: z
      .int()
      .min(0)
      .max(H * FINE),
  }),
  z.object({ act: z.literal('arm'), id: z.enum(ARM_IDS) }),
  z.object({ act: z.literal('storm') }),
  z.object({ act: z.literal('buy'), id: z.enum(NODE_IDS) }),
  z.object({ act: z.literal('build'), id: z.enum(BUILD_IDS), at: z.array(cell).min(1).max(40) }),
  /** Takes away what stands there, all of its price back. */
  z.object({ act: z.literal('raze'), at: cell }),
  z.object({ act: z.literal('raise'), at: cell }),
  z.object({ act: z.literal('night') }),
  z.object({ act: z.literal('fast'), on: z.boolean() }),
  z.object({ act: z.literal('onward'), on: z.boolean() }),
  /** Starts over with the turtle's claws. */
  z.object({ act: z.literal('rebirth') }),
  z.object({ act: z.literal('perk'), id: z.enum(PERK_IDS) }),
  /** Has read what came in while away. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'dusk'; night: number }
  /** A foe came out of the dark; `first`: of its kind. */
  | { kind: 'come'; id: number; first: boolean }
  | { kind: 'shot'; arm: ArmId; x: number; y: number }
  /** A tower shot at a place, or worked around itself. */
  | { kind: 'tower'; at: number; x: number; y: number }
  | { kind: 'hit'; id: number; x: number; y: number; harm: Harm; dmg: number; hard: boolean }
  | { kind: 'boom'; x: number; y: number; r: number }
  /** Lightning from place to place. */
  | { kind: 'bolt'; path: { x: number; y: number }[] }
  | { kind: 'slain'; id: number; k: number; x: number; y: number; cash: number; lucky: boolean }
  | { kind: 'bite'; x: number; y: number; dmg: number }
  /** A foe hacks at what is in its way, and what gave way. */
  | { kind: 'hack'; at: number }
  | { kind: 'broken'; at: number }
  | { kind: 'ablaze'; at: number }
  | { kind: 'trick'; id: number; what: string }
  | { kind: 'ready' }
  | { kind: 'storm' }
  | { kind: 'dawn'; night: number; cash: number; bonus: number; record: boolean }
  | { kind: 'fallen'; night: number; cash: number; share: number }
  /** The next ten nights are held somewhere else; what was built came back as money. */
  | { kind: 'moved'; place: number; cash: number }
  | { kind: 'bought'; id: NodeId; level: number }
  | { kind: 'built'; id: BuildId; at: number }
  | { kind: 'razed'; at: number; cash: number }
  | { kind: 'raised'; at: number; lv: number }
  | { kind: 'reborn'; claws: number }
  | { kind: 'perk'; id: PerkId; level: number }
  | { kind: 'no' };
export type Emit = (event: Event) => void;
