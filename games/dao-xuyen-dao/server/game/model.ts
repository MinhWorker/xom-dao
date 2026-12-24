import { z } from 'zod';
import { type ArtifactId, type Boon, UPGRADE_IDS, type UpgradeId } from './content.js';

export const TICK_RATE = 60;

/** The way the digger heads: 0 stands still, 1 to 8 clockwise from up. */
export const WAYS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];
export const DOWN = 5;

/** Whoever digs: at a cell, or `go` (0 to 1) of the way there from `fx, fy`. */
export interface Digger {
  x: number;
  y: number;
  fx: number;
  fy: number;
  go: number;
  /** Ticks to the next strike. */
  swing: number;
}

export interface Mole extends Digger {
  /** The cell it is after; -1 for none. */
  aim: number;
}

export interface Beast extends Digger {
  /** The layer it is of, which is its place in `BEASTS`. `swing` holds it after a strike. */
  kind: number;
  hurt: number;
  /** The cell it is after; -1 for none. */
  aim: number;
  /** On the way through ground, not the open. */
  slow?: boolean;
  /** Ores and bites eaten, and what striking it down gives for them. */
  ate: number;
  belly: number;
  /** Ticks left of running away, being rolled up, not biting and eating. */
  scared: number;
  ball: number;
  rest: number;
  chew: number;
  /** The cells behind its head, for a long one. */
  body: number[];
}

/** Something that goes off in `left` ticks. */
export interface Fuse {
  at: number;
  left: number;
  what: 'bomb' | 'barrel' | 'gas' | 'shatter';
  /** Place in a chain of crystals. */
  n: number;
}

export interface Dive {
  /** The layer it began in, and the row of the ground that `cells` begins with. */
  from: number;
  top: number;
  /** The ground from `top` down, a row after another, and the harm done to cells not broken yet. */
  cells: number[];
  hurt: Record<number, number>;
  digger: Digger;
  way: number;
  /** The straight way it last went (dx, dy), what it holds the tool towards. */
  face: [number, number];
  moles: Mole[];
  beasts: Beast[];
  /** Lamp oil left, and the most it has been. */
  lamp: number;
  full: number;
  bombs: number;
  fuses: Fuse[];
  streak: number;
  /** Ticks until the streak is lost. */
  hot: number;
  broken: number;
  strikes: number;
  /** Cells passed through or dug on a straight way: for the wind shoes and the anchor. */
  dash: number;
  straight: number;
  /** How often the hourglass has turned, and cells to its next turn. */
  turns: number;
  sand: number;
  /** Ticks left of triple strength. */
  skewer: number;
  cash: number;
  /** What was dug up: count and price by `layer * 32 + kind`. */
  haul: Record<number, [count: number, cash: number]>;
  deepest: number;
  relics: number[];
  time: number;
}

/** The last dive, as the camp tells of it. */
export interface Tale {
  cash: number;
  haul: Record<number, [count: number, cash: number]>;
  deepest: number;
  record: boolean;
  relics: number[];
}

export interface State {
  rng: number;
  phase: 'camp' | 'dive' | 'gift';
  tick: number;
  cash: number;
  ups: Record<UpgradeId, number>;
  /** Level of the rig in each layer. */
  rigs: number[];
  /** The deepest layer reached on this island, and the deepest row. */
  reached: number;
  deepest: number;
  /** Harm done to this island's core. */
  core: number;
  /** Islands dug through. */
  islands: number;
  relics: number[];
  artifacts: Partial<Record<ArtifactId, number>>;
  offer: ArtifactId[];
  dive: Dive | null;
  tale: Tale | null;
  dives: number;
  /** Beasts of each kind struck down, over all islands. */
  slain: number[];
  away: { seconds: number; cash: number } | null;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('go'), way: z.int().min(0).max(8) }),
  z.object({ act: z.literal('bomb') }),
  /** Goes down from a layer's station. */
  z.object({ act: z.literal('dive'), from: z.int().min(0).max(7) }),
  /** Comes up before the lamp is out. */
  z.object({ act: z.literal('up') }),
  z.object({ act: z.literal('buy'), id: z.enum(UPGRADE_IDS) }),
  z.object({ act: z.literal('rig'), layer: z.int().min(0).max(6) }),
  /** Takes one of the artifacts the core held, and climbs out on the next island. */
  z.object({ act: z.literal('gift'), pick: z.int().min(0).max(2) }),
  /** Has read what the rigs dug while away. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

/** Cells are given by column and row of the island (0: the topmost row of ground). */
export type Event =
  | { kind: 'strike'; x: number; y: number; what: number; crit: boolean }
  | {
      kind: 'broke';
      x: number;
      y: number;
      what: number;
      cash: number;
      by: 'hand' | 'mole' | 'blast';
    }
  | { kind: 'shatter'; x: number; y: number; what: number; n: number }
  | { kind: 'boom'; x: number; y: number; r: number; what: Fuse['what'] }
  | { kind: 'hurt'; x: number; y: number; beast: number; clang: boolean }
  | { kind: 'slain'; x: number; y: number; beast: number; cash: number; star: number }
  | { kind: 'ate'; x: number; y: number; what: number; beast: number; full: boolean }
  | { kind: 'bite'; x: number; y: number; beast: number; cash: number }
  | { kind: 'gone'; x: number; y: number; beast: number; cash: number }
  | { kind: 'fuse'; x: number; y: number }
  | { kind: 'wave'; x: number; y: number }
  | { kind: 'bolt'; x: number; y: number; to: [number, number][] }
  | { kind: 'burn'; x: number; y: number; good: boolean }
  | { kind: 'oil'; x: number; y: number; seconds: number }
  | { kind: 'boon'; x: number; y: number; boon: Boon }
  | { kind: 'relic'; x: number; y: number; relic: number }
  | { kind: 'layer'; layer: number; first: boolean }
  | { kind: 'core'; x: number; y: number; left: number; spill: boolean }
  | { kind: 'through' }
  | { kind: 'down'; from: number }
  | { kind: 'up'; cash: number; dark: boolean }
  | { kind: 'bought'; id: UpgradeId; level: number }
  | { kind: 'rigged'; layer: number; level: number }
  | { kind: 'island'; island: number }
  | { kind: 'no' };
export type Emit = (event: Event) => void;
