/**
 * The game's data: what a Match remembers (State), what each player sees (View) and the Room's
 * options.
 *
 * A Match is `rounds` rounds. Each round one seat deals ("cái", in turn round the table); the
 * others bet, everyone gets three cards and turns them over, and each player's hand is compared
 * with the dealer's: the stronger hand wins the bet. Points carry over from round to round; the
 * most points at the end wins. Arrays are indexed by seat.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';
import type { Card } from './cards.js';

/** The bets a player may place. */
export const BETS = [5, 10, 20] as const;
/** The bet of a player who didn't choose in time. */
export const DEFAULT_BET = 5;

/** How long each part of a round lasts, in ms. */
export const TIMES = { bet: 15_000, reveal: 20_000, showdown: 7_000 } as const;

export interface Result {
  seat: number;
  /** Points won (+) or lost (−) this round; the dealer's is the sum against everyone. */
  delta: number;
}

export interface State {
  /** 1-based. */
  round: number;
  rounds: number;
  /** `bet`: players bet; `reveal`: cards dealt, players turn them over; `showdown`: counted. */
  phase: 'bet' | 'reveal' | 'showdown' | 'over';
  dealer: number;
  points: number[];
  /** This round's bets (`null`: not yet, or the dealer). */
  bets: (number | null)[];
  /** Three cards per seat once dealt, `[]` before (secret until revealed). */
  hands: Card[][];
  revealed: boolean[];
  /** The last showdown's results (`null` before one). */
  results: Result[] | null;
  /** Counts every change, so the client knows a phase (and its clock) began anew. */
  step: number;
}

/** What a player sees: other players' cards only once they are turned over. */
export interface View extends Omit<State, 'hands'> {
  /** A seat's cards, or `null` while they are face down to this viewer. */
  hands: (Card[] | null)[];
}

export type Options = ManifestOptions<typeof manifest>;
