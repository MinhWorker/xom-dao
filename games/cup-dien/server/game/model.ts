import { z } from 'zod';

/** Nothing moves by itself, so the ticks only have to be short enough for a tap. */
export const TICK_RATE = 30;

/** The two power lines, told apart by colour and by one or two pips. */
export type Line = 0 | 1;

export type Cell =
  | { kind: 'source'; q: number; r: number; line: Line; arms: number }
  | { kind: 'house'; q: number; r: number; line: Line; arms: number }
  | { kind: 'puddle'; q: number; r: number }
  | Box;

/** A junction box: what the player turns. */
export interface Box {
  kind: 'box';
  q: number;
  r: number;
  /** The sides each of its wires reaches at the start: one wire, or two that cross without touching. */
  wires: readonly number[];
  /** Clockwise sixths from the start to where the level's answer has it. */
  goal: number;
  bolted: boolean;
  /** The neighbouring box it is geared to, which turns the other way; -1 for none. */
  gear: number;
}

export interface Level {
  cells: readonly Cell[];
  /** The turns allowed for the third bulb. */
  par: number;
}

/** What a level can earn, as bits: lit, without a short circuit, within `par`. */
export const LIT = 1;
export const CLEAN = 2;
export const NEAT = 4;

export interface State {
  /** The bulbs earned on each level, as bits. */
  bulbs: number[];
  /** The level on the board. */
  level: number;
  /** How far each cell is turned from its start. */
  turns: number[];
  /** Turns made on this try. */
  moves: number;
  /** Short circuits on this try. */
  trips: number;
  /** There is a short circuit now. */
  shorted: boolean;
  hinted: boolean;
  solved: boolean;
}

export const Input = z.discriminatedUnion('act', [
  z.object({ act: z.literal('turn'), cell: z.int().min(0).max(99) }),
  z.object({ act: z.literal('hint') }),
  z.object({ act: z.literal('reset') }),
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  /** `by` is clockwise sixths; a geared box turns with its partner. */
  | { kind: 'turn'; boxes: { cell: number; by: number }[]; hint: boolean }
  | { kind: 'bolted'; cell: number }
  | { kind: 'trip' }
  /** `earned`: this try's bulbs; `fresh`: those the level did not have yet. */
  | { kind: 'solved'; earned: number; fresh: number };
