/**
 * What a Match of Bom Nguyên Tố remembers. Rules for people: RULES.md.
 *
 * The Match opens with a pick: everyone chooses one of five elements and says they are ready.
 * Then a countdown, then the fight on an 11 × 9 garden of cells, as in a classic bomb game, with
 * a skill per element, a dash, pickups from crates and, late on, rings of stone closing in.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import { z } from 'zod';
import type manifest from '../../manifest.js';

export const TICK_RATE = 20;
export const SNAPSHOT_RATE = 10;
const s = (seconds: number) => Math.round(seconds * TICK_RATE);

export const COLS = 11;
export const ROWS = 9;

/** Ticks the pick lasts at most (15 s). */
export const PICK_TICKS = s(15);
/** Ticks from the end of the pick to the fight (3 s). */
export const COUNTDOWN_TICKS = s(3);
/** Ticks the fight lasts at most (3 min). */
export const MATCH_TICKS = s(180);
/** Ticks into the fight when the first ring of stone falls, then the time between rings. */
export const SHRINK_AT = s(120);
export const SHRINK_EVERY = s(12);
/** Ticks a ring glows before it falls. */
export const SHRINK_WARN = s(5);
/** Rings that fall at most: the 11 × 9 garden ends as one row of three cells. */
export const MAX_RINGS = 4;

export const MAX_HP = 100;
export const BOMB_DAMAGE = 35;
export const GUARD_TICKS = s(0.7);
export const FUSE_TICKS = s(2.5);
export const BLAST_TICKS = 13;
export const RANGE = 2;
export const MAX_RANGE = 5;
export const BOMBS = 2;
export const MAX_BOMBS = 4;
/** Cells a second. */
export const SPEED = 3.2;
export const MAX_SPEED = 4.5;
export const SPEED_UP = 0.4;
export const HEAL = 30;
/** Chance a broken crate leaves a pickup. */
export const DROP_CHANCE = 0.55;

export const SKILL_COOLDOWN = s(14);
/** Ticks after the skill in which bombs take the element. */
export const BOOST_TICKS = s(6);
export const DASH_TICKS = 13;
export const DASH_COOLDOWN = s(5);
export const DASH_FACTOR = 1.8;

export const FIRE_DAMAGE = 15;
export const SLOW_TICKS = s(2);
export const STUN_TICKS = s(0.9);
export const ZAP_DAMAGE = 20;
export const ZAP_REACH = 2.5;
export const FREEZE_TICKS = s(1.5);
export const FROST_RANGE = 2;
export const GUST_RANGE = 3;
export const GUST_PUSH = 2;
export const GUST_DAMAGE = 20;

export const ELEMENTS = ['fire', 'water', 'lightning', 'ice', 'wind'] as const;
export type Element = (typeof ELEMENTS)[number];

export const DIRS = ['none', 'up', 'down', 'left', 'right'] as const;
export type Dir = (typeof DIRS)[number];
export type Facing = Exclude<Dir, 'none'>;

export const DELTA: Record<Facing, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

/**
 * What a player sends. During the pick: `pick` an element, `ready`. During the fight: the
 * direction held, and once each `bomb`, `skill` or `dash`.
 */
export const inputSchema = z.object({
  move: z.enum(DIRS),
  bomb: z.boolean().optional(),
  skill: z.boolean().optional(),
  dash: z.boolean().optional(),
  pick: z.enum(ELEMENTS).optional(),
  ready: z.boolean().optional(),
});
export type Input = z.infer<typeof inputSchema>;

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];

/** `#` a stone pillar, `x` a fallen ring, `c` a crate, `.` grass. */
export type Tile = '#' | 'x' | 'c' | '.';

export interface Cell {
  x: number;
  y: number;
}

export type ItemKind = 'heal' | 'range' | 'bomb' | 'speed';

export interface Item extends Cell {
  id: number;
  kind: ItemKind;
}

export interface Player {
  seat: number;
  /** Players on the same side never hurt each other; in solo everyone is their own side. */
  side: number;
  element: Element;
  ready: boolean;
  x: number;
  y: number;
  hp: number;
  move: Dir;
  /** The last direction walked: where skills and lines aim. */
  facing: Facing;
  speed: number;
  range: number;
  bombs: number;
  guard: number;
  skillCd: number;
  /** Ticks left in which a bomb takes the element. */
  boost: number;
  dash: number;
  dashCd: number;
  frozen: number;
  stunned: number;
  slowed: number;
  out: number | null;
}

/** `plain` for a bomb placed without a boost. */
export type BombKind = Exclude<Element, 'ice'> | 'plain';

export interface Bomb {
  id: number;
  owner: number;
  x: number;
  y: number;
  fuse: number;
  /** Ticks the bomb stays frozen: its fuse waits. */
  frozen: number;
  kind: BombKind;
  range: number;
  /** The axis a water or lightning bomb lies along. */
  facing: Facing;
  free: number[];
}

/** `frost` and `gust` are a skill's flash: they hurt or freeze when cast, not while they show. */
export type BlastKind = BombKind | 'frost' | 'gust';

export interface Blast {
  id: number;
  owner: number;
  kind: BlastKind;
  cells: Cell[];
  /** The bomb's cell (or the caster's). */
  x: number;
  y: number;
  damage: number;
  left: number;
}

export type Phase = 'pick' | 'fight';

export interface State {
  phase: Phase;
  /** The tick the fight starts at; 0 while the pick goes on. */
  startAt: number;
  rows: string[];
  players: Player[];
  bombs: Bomb[];
  blasts: Blast[];
  items: Item[];
  /** Rings of stone fallen so far. */
  rings: number;
  /** A zap of lightning to draw: from a bomb to who it hit, and the tick. */
  zaps: { from: Cell; to: number; at: number }[];
  nextId: number;
}

/** When the fight ends, once it has a start. */
export const endOf = (state: State) => state.startAt + COUNTDOWN_TICKS + MATCH_TICKS;
/** When the fight begins (after the countdown). */
export const fightAt = (state: State) => state.startAt + COUNTDOWN_TICKS;

/** The tick ring `ring` (0 the outermost) falls at. */
export const ringAt = (state: State, ring: number) =>
  fightAt(state) + SHRINK_AT + ring * SHRINK_EVERY;

/** Which ring a cell belongs to: 0 for the edge, growing inwards. */
export const ringOf = (x: number, y: number) => Math.min(x, y, COLS - 1 - x, ROWS - 1 - y);
