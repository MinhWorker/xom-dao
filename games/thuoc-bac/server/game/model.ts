import { z } from 'zod';

/** Inputs are read this often a second: nothing moves by itself. */
export const TICK_RATE = 30;

/** What goes in the pot besides the ingredients. `kho` is a dry pot. */
export const BASES = ['kho', 'nuoc', 'ruou', 'dau'] as const;
export type Base = (typeof BASES)[number];

/** Heat and time by their place: no fire, small, medium, big; short, medium, long. */
export const FIRES = 4;
export const TIMES = 3;

export const MOST_ITEMS = 4;

/** What a recipe gives, what each hint on it takes off, and what is always kept. */
export const POINTS = 10;
export const HINT_COST = 2;
export const LEAST = 2;

/** So many of the latest brews are kept for the notebook. */
export const KEEP_TRIED = 40;

export interface Pot {
  base: Base;
  fire: number;
  time: number;
  /** Ids of ingredients and of finished goods, in the order they went in. */
  items: string[];
}

/** What a brew came to. */
export type Verdict =
  /** A recipe of the notebook, for the first time. */
  | { kind: 'new'; id: string }
  | { kind: 'known'; id: string }
  /** The right ingredients of a recipe not found yet; the first thing that is wrong. */
  | { kind: 'base' }
  | { kind: 'fire'; much: boolean }
  | { kind: 'time'; much: boolean }
  /** One ingredient short of a recipe not found yet, or one too many. */
  | { kind: 'less' }
  | { kind: 'more' }
  | { kind: 'none' };

export interface State {
  /** The recipes found, in order. */
  found: string[];
  /** How many hints were asked for each recipe. */
  hints: Record<string, number>;
  /** The latest brews, newest first, each different. */
  tried: { pot: Pot; verdict: Verdict }[];
  /** All brews so far. */
  brews: number;
}

const id = z.string().min(1).max(24);

export const Input = z.discriminatedUnion('act', [
  z.object({
    act: z.literal('brew'),
    base: z.enum(BASES),
    fire: z
      .int()
      .min(0)
      .max(FIRES - 1),
    time: z
      .int()
      .min(0)
      .max(TIMES - 1),
    items: z.array(id).min(1).max(MOST_ITEMS),
  }),
  z.object({ act: z.literal('hint'), id }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  /** `raws` came to the shelf because of it. */
  | { kind: 'brew'; pot: Pot; verdict: Verdict; points: number; raws: string[] }
  | { kind: 'hint'; id: string };
