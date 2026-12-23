/**
 * What Mạt Chược remembers and what each player sees.
 *
 * A Match is a few hands ("ván nhỏ"); the deal passes on after each. In a hand the seat whose
 * turn it is draws (`turn`), discards, and the others may take the discard (`claim`).
 */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';
import type { Fan } from './scoring.js';
import type { Tile } from './tiles.js';

export const SEATS = 4;
/** The shuffle and the deal on screen (ms), before the dealer plays. */
export const DEAL_MS = 4200;
/** How long a hand's result stays up unless everyone wants to go on. */
export const SHOW_MS = 25_000;
/** The end of the last hand on screen before the Match ends. */
export const LAST_SHOW_MS = 9000;

export interface Meld {
  type: 'chow' | 'pong' | 'kong';
  /** Lowest first. */
  tiles: Tile[];
  /** Who discarded `taken`; null for a cống drawn by oneself. */
  from: number | null;
  taken: Tile | null;
  /** A cống nobody gave a tile to. */
  hidden: boolean;
}

/** What a seat may do with a discard. A chow names the two tiles it uses from the hand. */
export type Claim =
  | { type: 'win' }
  | { type: 'kong' }
  | { type: 'pong' }
  | { type: 'chow'; tiles: [Tile, Tile] };

export interface Claims {
  tile: Tile;
  from: number;
  /** The tile is being added to a phỗng: it can only be won with. */
  robbing: boolean;
  options: Claim[][];
  /** `undefined` while someone still thinks, null for a pass. */
  answers: (Claim | null | undefined)[];
}

export interface HandResult {
  /** −1: the wall ran out. */
  winner: number;
  /** Who gave the winning tile; null when it was drawn. */
  from: number | null;
  tile: Tile | null;
  fans: Fan[];
  total: number;
  points: number[];
  /** Everyone's concealed tiles, the winner's with the winning one. */
  hands: Tile[][];
}

/** deal: shuffling and dealing; turn: `turn` has 3n + 2 tiles and plays; claim: others may take
 * the discard; show: the hand's result; over: the Match ended. */
export type Phase = 'deal' | 'turn' | 'claim' | 'show' | 'over';

export interface State {
  /** The hand being played, from 1. */
  hand: number;
  hands: number;
  seconds: number;
  minFan: number;
  phase: Phase;
  dealer: number;
  /** The wind of the round: 0 Đông, 1 Nam. */
  wind: number;
  turn: number;
  wall: Tile[];
  /** Each seat's concealed tiles, sorted. */
  racks: Tile[][];
  /** What `turn` just drew; null after taking a discard. */
  drawn: Tile | null;
  /** It was drawn to replace a cống. */
  afterKong: boolean;
  melds: Meld[][];
  flowers: Tile[][];
  discards: Tile[][];
  /** The latest discard still on the table. */
  last: { seat: number; tile: Tile } | null;
  claims: Claims | null;
  points: number[];
  results: HandResult[];
  /** Who has seen enough of the result. */
  ready: boolean[];
  /** Counts every change. */
  step: number;
}

/** What one player sees: their own tiles; of the others only how many. */
export interface View extends Omit<State, 'racks' | 'wall' | 'claims' | 'drawn'> {
  rack: Tile[];
  counts: number[];
  wall: number;
  /** The tile this player just drew, on their turn. */
  drawn: Tile | null;
  /** `turn` has drawn and not taken a discard. */
  drew: boolean;
  /** What this player may still do with the discard. */
  claims: Claim[] | null;
  /** Whether this player can declare ù on their turn. */
  canWin: boolean;
}

/** Time to answer a discard (s). */
export const claimSeconds = (seconds: number) => Math.max(6, Math.round(seconds / 2));

/** 0 Đông … 3 Bắc. */
export const seatWind = (seat: number, dealer: number) => (seat - dealer + SEATS) % SEATS;

export type Options = ManifestOptions<typeof manifest>;
