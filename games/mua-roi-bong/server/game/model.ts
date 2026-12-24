import { z } from 'zod';
import type { Held, Pose } from './shadow.js';
import type { ThingId } from './things.js';

/** Nothing moves by itself, so the ticks only have to be short enough for a tap. */
export const TICK_RATE = 30;

/** What a thing can be done to besides being moved. */
export type Dial = 'roll' | 'turn' | 'size';

/** A thing and the pose the picture needs it in. */
export type Goal = Held;

export interface Level {
  id: string;
  chapter: number;
  dials: readonly Dial[];
  /** Where each lamp is, left or right of the middle. */
  lamps: readonly number[];
  goals: readonly Goal[];
  /** The times a thing may be taken up for the third lantern. */
  par: number;
}

/** What a level can earn, as bits: done, without a hint, within `par`. */
export const DONE = 1;
export const ALONE = 2;
export const DEFT = 4;

export interface State {
  /** The lanterns earned on each level, as bits. */
  lit: number[];
  /** The level before the lamp. */
  level: number;
  /** How each of the level's things is held. */
  poses: Pose[];
  /** The goal each thing is in, -1 for none. */
  slots: number[];
  /** The thing in hand; -1 before the first. */
  hand: number;
  /** Times another thing was taken up on this try. */
  takes: number;
  hinted: boolean;
  solved: boolean;
}

/** A place on the wall is told in twentieths of a unit. */
export const GRID = 20;

export const Input = z.discriminatedUnion('act', [
  z.object({
    act: z.literal('place'),
    item: z.int().min(0).max(15),
    x: z.int().min(-120).max(120),
    y: z.int().min(-100).max(100),
    roll: z.int().min(0).max(23),
    turn: z.int().min(0).max(23),
    size: z.int().min(0).max(6),
  }),
  z.object({ act: z.literal('hint') }),
  z.object({ act: z.literal('reset') }),
  z.object({ act: z.literal('open'), level: z.int().min(0).max(999) }),
]);
export type Input = z.infer<typeof Input>;

export type Event =
  | { kind: 'open' }
  /** A thing was put somewhere; `fits`: it is where the picture needs it now and was not before. */
  | { kind: 'place'; item: number; fits: boolean; hint: boolean }
  /** `earned`: this try's lanterns; `fresh`: those the level did not have yet. */
  | { kind: 'solved'; earned: number; fresh: number };

export type { ThingId };
