import { z } from 'zod';
import {
  type Bag,
  CROP_IDS,
  type CropId,
  type CustomerId,
  ITEM_IDS,
  type Item,
  type NodeId,
  PERK_IDS,
  type PerkId,
  RECIPE_IDS,
  type RecipeId,
  STATION_IDS,
  type StationId,
  UPGRADE_IDS,
  type UpgradeId,
  type Weather,
} from './content.js';

export const TICK_RATE = 10;

/** What a plot can need: plough, sow, water, clear pests, harvest. */
export const JOBS = ['cay', 'gieo', 'tuoi', 'sau', 'gat'] as const;
export type Job = (typeof JOBS)[number];
/** What the crew may do unasked: every job, and feeding the soil with straw. */
export const DUTIES = [...JOBS, 'bon'] as const;
export type Duty = (typeof DUTIES)[number];

export interface Plot {
  stage: 'bare' | 'ready' | 'grow' | 'ripe';
  /** What grows, or grew last. */
  crop: CropId | null;
  /** What to sow next. */
  plan: CropId;
  /** How far the crop is, 0 to 1. */
  grown: number;
  /** 0 to 100. */
  water: number;
  soil: number;
  /** Work done on the job at hand. */
  work: number;
  /** Whether pests are in it, and the share of the crop they have eaten. */
  pest: boolean;
  eaten: number;
  /** Seconds it has stood ripe. */
  stood: number;
}

export interface Works {
  level: number;
  crew: number;
  recipe: RecipeId;
  on: boolean;
  /** Stops at this many of its main product in the store; 0 fills the store. */
  stop: number;
  /** Seconds of work done on the batch, whose goods are already taken from the store; -1: no batch. */
  done: number;
  /** How many recipes the batch holds, and of which kind. */
  size: number;
  batch: RecipeId;
}

export interface Order {
  id: number;
  /** A customer, or the season (0 to 3) whose feast it is. */
  from: CustomerId | number;
  wants: Bag;
  cash: number;
  fame: number;
  /** Seconds left, and how many it had. */
  left: number;
  wait: number;
}

/** One hand of the field crew: the plot it is at or walking to (-1: resting). */
export interface Hand {
  plot: number;
  walk: number;
}

/** One drone: the plot it works or flies to (-1: on its mat), ticks still to fly, and its next tap. */
export interface Drone {
  plot: number;
  fly: number;
  /** Fills by its taps a tick; it taps at 1. */
  charge: number;
}

/** What the house did while the player was away, until read. */
export interface Away {
  seconds: number;
  cash: number;
}

export interface State {
  rng: number;
  day: number;
  /** Seconds into the day. */
  clock: number;
  weather: Weather;
  /** The next three days'; the player sees as many as the upgrade shows. */
  ahead: Weather[];
  cash: number;
  /** Fame of this generation, and of all. */
  fame: number;
  allFame: number;
  level: number;
  /** Income a second, smoothed over some minutes. */
  income: number;
  took: number;
  store: Record<Item, number>;
  /** What the store has ever held: the goods the player knows. */
  known: Item[];
  /** Price of each at the market against a full one, 0.3 to 1. */
  market: Record<Item, number>;
  hot: Item | null;
  /** Goods sold unasked, and how many of each to keep. */
  keep: Partial<Record<Item, number>>;
  plots: Plot[];
  hands: Hand[];
  drones: Drone[];
  duties: Record<Duty, boolean>;
  works: Partial<Record<StationId, Works>>;
  crew: number;
  ups: Partial<Record<UpgradeId, number>>;
  orders: Order[];
  /** Seconds to the next order. */
  next: number;
  serial: number;
  loyal: Partial<Record<CustomerId, number>>;
  goal: number;
  counts: Record<string, number>;
  born: number;
  gold: number;
  perks: Partial<Record<PerkId, number>>;
  away: Away | null;
}

const count = z.int().min(1).max(1_000_000);
const plot = z.int().min(0).max(63);
const item = z.enum(ITEM_IDS);
const station = z.enum(STATION_IDS);

export const Input = z.discriminatedUnion('act', [
  /** Work on a plot by hand. */
  z.object({ act: z.literal('tap'), plot }),
  z.object({ act: z.literal('feed'), plot }),
  /** What a plot, or every plot, sows next. */
  z.object({ act: z.literal('plan'), plot: plot.nullable(), crop: z.enum(CROP_IDS) }),
  z.object({ act: z.literal('duty'), duty: z.enum(DUTIES), on: z.boolean() }),
  z.object({ act: z.literal('land') }),
  z.object({ act: z.literal('build'), station }),
  z.object({ act: z.literal('raise'), station }),
  z.object({ act: z.literal('recipe'), station, recipe: z.enum(RECIPE_IDS) }),
  z.object({ act: z.literal('switch'), station, on: z.boolean() }),
  z.object({ act: z.literal('stop'), station, at: z.int().min(0).max(1_000_000) }),
  /** Work in a workshop by hand. */
  z.object({ act: z.literal('poke'), station }),
  z.object({ act: z.literal('hire') }),
  /** Moves one of the crew from the fields to a workshop, or back. */
  z.object({ act: z.literal('post'), station, by: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ act: z.literal('sell'), item, count }),
  z.object({ act: z.literal('keep'), item, count: z.int().min(0).max(1_000_000).nullable() }),
  z.object({ act: z.literal('deliver'), order: z.int() }),
  z.object({ act: z.literal('refuse'), order: z.int() }),
  z.object({ act: z.literal('upgrade'), id: z.enum(UPGRADE_IDS) }),
  z.object({ act: z.literal('goal') }),
  z.object({ act: z.literal('heir') }),
  z.object({ act: z.literal('perk'), id: z.enum(PERK_IDS) }),
  /** Has read what happened while away. */
  z.object({ act: z.literal('back') }),
]);
export type Input = z.infer<typeof Input>;

/** What happened. Together these tell of every change of goods and money, with its cause. */
export type Event =
  | { kind: 'work'; plot: number; job: Job | 'cham'; by: 'tay' | 'drone' }
  /** `cash` is what the seed cost. */
  | { kind: 'done'; plot: number; job: Job; cash: number }
  | { kind: 'reap'; plot: number; item: Item; count: number; straw: number }
  | { kind: 'feed'; plot: number; straw: number }
  /** Crop lost where it stands: eaten by pests, shed when overripe or laid flat by a storm. */
  | { kind: 'waste'; plot: number; item: Item; count: number; why: 'sau' | 'rung' | 'bao' }
  | { kind: 'pest'; plot: number }
  /** A batch starts: what it took from the store and the purse. */
  | { kind: 'begin'; station: StationId; takes: Bag; cash: number }
  | { kind: 'made'; station: StationId; makes: Bag; lucky: boolean }
  | { kind: 'poke'; station: StationId }
  | { kind: 'built'; station: StationId; level: number; cash: number }
  | { kind: 'sold'; item: Item; count: number; cash: number; auto: boolean }
  | { kind: 'order'; order: number }
  | {
      kind: 'delivered';
      order: number;
      from: CustomerId | number;
      goods: Bag;
      cash: number;
      fame: number;
    }
  | { kind: 'lost'; order: number; from: CustomerId | number }
  | { kind: 'level'; level: number }
  | { kind: 'day'; weather: Weather; season: boolean }
  | { kind: 'bought'; node: NodeId; cash: number }
  /** The family's savings, for a farm that starts over. */
  | { kind: 'gift'; cash: number }
  | { kind: 'goal'; cash: number }
  | { kind: 'heir'; gold: number }
  | { kind: 'no'; why: string };
export type Emit = (event: Event) => void;
