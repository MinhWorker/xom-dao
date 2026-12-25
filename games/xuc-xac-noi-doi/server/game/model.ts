/**
 * The game's data: what a Match remembers (State), what each player sees (View), the Room's
 * options and the timing the client and the server share.
 *
 * Each round everyone rolls their dice in secret. In turn they claim how many dice of one face lie
 * on the whole table, each claim above the last, until someone calls the claim before theirs a
 * lie. All dice are shown and counted: whoever was wrong loses one. The last with dice wins.
 * Arrays are indexed by seat.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';

/** "At least `count` dice on the table show `face`." */
export interface Claim {
  count: number;
  face: number;
}

export interface Bid extends Claim {
  seat: number;
}

/** How a call ended. */
export interface Verdict {
  /** Who called, and whose claim it was. */
  caller: number;
  bidder: number;
  /** How many dice showed the claimed face, and whether that made the claim true. */
  total: number;
  honest: boolean;
  /** Who loses a die. */
  loser: number;
}

export interface State {
  /** 1-based. */
  round: number;
  /** `bid`: claims in turn; `reveal`: a claim was called and every die is shown. */
  phase: 'bid' | 'reveal' | 'over';
  wild: boolean;
  /** Everyone's dice (secret until the reveal), sorted; `[]` for who is out. */
  dice: number[][];
  /** Whose turn it is; in `reveal`, who called. */
  turn: number;
  /** This round's claims, oldest first. */
  bids: Bid[];
  verdict: Verdict | null;
  /** Who is out, first out first. */
  out: number[];
  /** Counts every change, so the client knows a turn (and its clock) began anew. */
  step: number;
}

/** What a player sees: other players' dice only at the reveal. */
export interface View extends Omit<State, 'dice'> {
  /** A seat's dice, or `null` while they are hidden from this viewer. */
  dice: (number[] | null)[];
  /** How many dice each seat has. */
  counts: number[];
}

export type Options = ManifestOptions<typeof manifest>;

/** How long a player has for a turn (ms). */
export const TURN_MS = 30_000;

/** How long the client shows each thing (ms). The server waits for them. */
export const PACE = {
  /** The cups are shaken and set down. */
  roll: 1900,
  /** "Nói dối!" is shouted. */
  shout: 1100,
  /** The cups are lifted. */
  lift: 900,
  /** One matching die is counted. */
  count: 330,
  /** The verdict is read, and the die taken off the table. */
  verdict: 1500,
  lose: 1700,
} as const;

/** How long the reveal of `total` matching dice takes. */
export const revealMs = (total: number) =>
  PACE.shout + PACE.lift + total * PACE.count + PACE.verdict + PACE.lose;
