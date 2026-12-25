/**
 * What Thương Hội Ngọc remembers and what each player sees.
 *
 * In turn, everyone takes gems, puts a jewel aside or buys one. A jewel bought pays one gem of its
 * kind in every later purchase. Once someone has the points to win, the round is played out and
 * the most points win. Everything is open but the order of the decks.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';
import type { Gems } from './cards.js';

export type Options = ManifestOptions<typeof manifest>;
export type BotLevel = Options['level'];

/** Gems a player may keep at the end of their turn, gold included. */
export const MOST_GEMS = 10;
/** Jewels a player may have put aside. */
export const MOST_HELD = 3;
/** Taking two of a gem needs this many in the bank. */
export const PAIR_FROM = 4;
/** Jewels of each tier on sale. */
export const STALLS = 4;
export const GOLD_COINS = 5;
/** How many of each gem the bank starts with: two players can never empty it. */
export const bankFor = (players: number) => players + 3;
export const guestsFor = (players: number) => Math.min(4, players + 1);

/** The clock of a turn also waits this long (ms) for what the last one shows on screen. */
export const SHOW_MS = 1500;

/** One player's shop. */
export interface Shop {
  /** Gems by number, gold last. */
  gems: Gems;
  /** The jewels bought, oldest first. */
  cards: number[];
  /** The jewels put aside. */
  held: number[];
  guests: number[];
  points: number;
}

/** The last thing that happened, which the client plays. */
export type Deed = { seat: number; late?: boolean } & (
  | { did: 'take'; gems: Gems; back: Gems }
  | { did: 'hold'; card: number; gold: boolean; back: Gems }
  | { did: 'buy'; card: number; paid: Gems; held: boolean; guests: number[] }
  | { did: 'pass' }
);

export interface State {
  /** Counts the turns played. */
  step: number;
  target: number;
  seconds: number;
  phase: 'play' | 'over';
  /** Who began, and whose turn it is. */
  first: number;
  turn: number;
  /** Someone has the points: the Match ends when it is `first`'s turn again. */
  last: boolean;
  bank: Gems;
  /** The jewels on sale by tier; `null` once a deck has run out. */
  market: (number | null)[][];
  decks: number[][];
  guests: number[];
  shops: Shop[];
  deed: Deed | null;
  /** Turns passed in a row: once nobody can move, the Match ends. */
  passes: number;
}

export interface View extends Omit<State, 'decks'> {
  /** How many jewels each deck still has. */
  decks: number[];
}
