/**
 * What Mậu Binh remembers and what each player sees.
 *
 * A Match is several rounds ("vòng"). Each round deals 13 cards to everyone; everyone arranges
 * them in secret into chi 1 (5 cards), chi 2 (5) and chi 3 (3), then all rows are shown at once
 * and every pair of players settles (scoring.ts). The most points after the last round wins.
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';
import type { Card, Rows } from './cards.js';
import type { Duel, SpecialKind } from './scoring.js';

/** The deal and the round's announcement on screen (ms), before arranging starts. */
export const DEAL_MS = 2600;

/**
 * The reveal on screen (ms): chi 1, 2, 3 turned over one after another, a cut-in for tới trắng
 * and sập 3 chi, then everyone's total. The server waits for it before going on.
 */
export const REVEAL = { introMs: 900, specialMs: 1800, chiMs: 1700, scoopMs: 1400, totalMs: 1200 };
export function revealMs(result: Pick<RoundResult, 'specials' | 'duels'>) {
  const specials = result.specials.some(Boolean) ? REVEAL.specialMs : 0;
  const scoops = result.duels.some((d) => d.scoop !== 0) ? REVEAL.scoopMs : 0;
  return REVEAL.introMs + specials + 3 * REVEAL.chiMs + scoops + REVEAL.totalMs;
}
/** The round's scores stay up this long after the reveal, before the next deal. */
export const ROUND_OVER_MS = 5000;
/** The client hands in what it has this long before the clock runs out. */
export const LAST_CALL_MS = 2000;

/** How a round ended: everyone's rows and the scores. */
export interface RoundResult {
  rows: Rows[];
  /** Binh lủng. */
  fouls: boolean[];
  /** Arranged by the computer when time ran out. */
  auto: boolean[];
  specials: (SpecialKind | null)[];
  duels: Duel[];
  /** Points each seat got in this round. */
  points: number[];
}

/** deal: the cards fly out; arrange: everyone arranges in secret; show: the rows are shown and
 * scored, until the next deal; over: the Match ended. */
export type Phase = 'deal' | 'arrange' | 'show' | 'over';

export interface State {
  /** The round being played, from 1. */
  round: number;
  rounds: number;
  /** Time to arrange (s). */
  seconds: number;
  phase: Phase;
  /** Each seat's 13 cards, sorted. */
  hands: Card[][];
  /** The rows each seat handed in ("Xong"), `null` while still arranging. */
  rows: (Rows | null)[];
  /** Match points per seat. */
  points: number[];
  results: RoundResult[];
  /** Counts every change, so a client knows a phase (and its clock) began anew. */
  step: number;
}

/** What one player sees: their own cards and rows; of the others only who is done. */
export interface View extends Omit<State, 'hands' | 'rows'> {
  /** This player's cards (empty for a spectator). */
  hand: Card[];
  /** The rows this player handed in, `null` if not (yet). */
  mine: Rows | null;
  /** Who has handed in their rows. */
  ready: boolean[];
}

export type Options = ManifestOptions<typeof manifest>;
