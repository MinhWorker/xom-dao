/** What the picture shows at a place: the ground of a dive where there is one, else the island as it lies. */
import { K, LAYERS } from '../server/game/content.js';
import { layerAt, ROWS, TOPS } from '../server/game/economy.js';
import { kindAt } from '../server/game/ground.js';
import type { Dive } from '../server/game/model.js';
import { MIDDLE, WIDTH } from '../server/game/tuning.js';
import { hash } from './paint.js';

/** The world's sides, which nothing digs through. */
export const SIDE = -1;

/** Open to the eye: the ground's edge is drawn against it. */
export const isOpen = (kind: number) => kind === K.open || kind === K.lava || kind === K.core;

function still(x: number, row: number, deepest: number, island: number): number {
  const layer = layerAt(row);
  if (x === MIDDLE && row < deepest) return K.open;
  const floor = TOPS[layer + 1] ?? ROWS;
  if (Math.abs(x - MIDDLE) <= 1 && row >= floor - 3 && floor < deepest) return K.open;
  if (row === floor - 1 && layer < LAYERS.length - 1) return K.seam;
  const h = hash(x, row, 17 + island);
  if (h < 0.09) return K.oreA;
  if (h < 0.12) return K.oreB;
  if (h < 0.15) return K.rock;
  return K.soil;
}

export function shownAt(
  dive: Dive | null,
  x: number,
  row: number,
  deepest: number,
  island: number,
): number {
  if (row < 0) return K.open;
  if (x < 0 || x >= WIDTH || row >= ROWS) return SIDE;
  return (dive && kindAt(dive, x, row)) ?? still(x, row, deepest, island);
}
