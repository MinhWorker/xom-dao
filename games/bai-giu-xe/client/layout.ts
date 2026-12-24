/**
 * Where everything stands, in cells, the lot's middle being 0. It is laid out for a wide window: a road goes round the
 * lot, on the right are the waiting places and the queue, and the pick-up point is at the bottom right, where the road
 * leaves. For a tall window all of it is turned a quarter to the left, so that the queue stands at the top.
 */
import { hubCorner } from '@xomdao/bridge';
import type { Dir, Lot } from '../server/game/lot.js';
import { LENGTH, turned, type Vehicle } from '../server/game/lot.js';

export interface Spot {
  x: number;
  z: number;
}

export const AIM: Record<Dir, Spot> = {
  R: { x: 1, z: 0 },
  D: { x: 0, z: 1 },
  L: { x: -1, z: 0 },
  U: { x: 0, z: -1 },
};

/** From the lot's edge to the middle of the road, and half the road's width. */
export const VERGE = 0.64;
export const LANE = 0.52;
/** Vehicles shrink a little once they are out, which leaves the kerb room for people. */
export const OUTSIDE = 0.8;
const BAY_GAP = 0.98;
const QUEUE_GAP = 0.63;

export interface Site {
  width: number;
  height: number;
  /** Half the lot. */
  half: Spot;
  /** The road's middle line around the lot: half its size. */
  ring: Spot;
  bays: Spot[];
  pick: Spot;
  /** Where the customers stand, first come first. */
  queue: Spot[];
  /** Where the man who keeps the lot stands. */
  keeper: Spot;
  /** All that must be seen. */
  box: { left: number; right: number; top: number; bottom: number };
}

export function siteOf({ width, height, bays, queue }: Lot): Site {
  const half = { x: width / 2, z: height / 2 };
  const ring = { x: half.x + VERGE, z: half.z + VERGE };
  const pick = { x: ring.x, z: ring.z + 0.42 };
  const first = pick.z - 1.2 - (bays - 1) * BAY_GAP;
  const top = Math.min(first - 1.15, -half.z + 0.1);
  const line: Spot[] = [];
  let at = { x: ring.x + 1, z: pick.z + 0.05 };
  let way = AIM.R;
  let column = 0;
  for (let i = 0; i < queue.length; i++) {
    line.push(at);
    const to = { x: at.x + way.x * QUEUE_GAP, z: at.z + way.z * QUEUE_GAP };
    if (way === AIM.R && to.x > ring.x + 3.35) {
      way = AIM.U;
      at = { x: at.x, z: at.z - QUEUE_GAP };
    } else if (way === AIM.U && to.z < top) {
      column++;
      way = AIM.D;
      at = { x: at.x + 0.68, z: at.z };
    } else at = to;
  }
  return {
    width,
    height,
    half,
    ring,
    pick,
    bays: Array.from({ length: bays }, (_, k) => ({ x: ring.x + 1.68, z: first + k * BAY_GAP })),
    queue: line,
    keeper: { x: ring.x + 1.05, z: first - 0.95 },
    box: {
      left: -ring.x - LANE - 0.1,
      right: ring.x + 3.35 + (column ? 0.68 : 0) + 0.35,
      top: Math.min(-ring.z - LANE, first - 1.25),
      bottom: pick.z + 0.42,
    },
  };
}

/** The middle of a cell. */
export const cellAt = ({ width, half }: Pick<Site, 'width' | 'half'>, cell: number): Spot => ({
  x: (cell % width) + 0.5 - half.x,
  z: Math.floor(cell / width) + 0.5 - half.z,
});

/** The middle of a vehicle whose nose is in `nose`. */
export function middleOf(site: Site, { kind, dir }: Vehicle, nose: number): Spot {
  const { x, z } = cellAt(site, nose);
  const by = (LENGTH[kind] - 1) / 2;
  return { x: x - AIM[dir].x * by, z: z - AIM[dir].z * by };
}

/** The cell a point is in, or -1. */
export function cellUnder({ width, height, half }: Site, { x, z }: Spot): number {
  const [column, row] = [Math.floor(x + half.x), Math.floor(z + half.z)];
  return column < 0 || row < 0 || column >= width || row >= height ? -1 : row * width + column;
}

/** A direction on the screen as one of the lot: on a tall window that lies turned to the left. */
export const across = (dir: Dir, tall: boolean): Dir => (tall ? turned(dir, 1) : dir);

/**
 * The way from the lot to the right street, at the height `z`: out by the side `dir`, then round the shorter way.
 */
export function wayOut({ ring }: Site, from: Spot, dir: Dir, z: number): Spot[] {
  const { x, z: down } = ring;
  switch (dir) {
    case 'R':
      return [from, { x, z: from.z }, { x, z }];
    case 'U':
      return [from, { x: from.x, z: -down }, { x, z: -down }, { x, z }];
    case 'D':
      return [from, { x: from.x, z: down }, { x, z: down }, { x, z }];
    case 'L': {
      const over = from.z + down + Math.abs(z + down);
      const under = down - from.z + Math.abs(z - down);
      const side = over < under ? -down : down;
      return [from, { x: -x, z: from.z }, { x: -x, z: side }, { x, z: side }, { x, z }];
    }
  }
}

/** The way a finger has gone, once it is clear; `null` before. */
export function swipeOf(dx: number, dy: number, least = 20): Dir | null {
  const [w, h] = [Math.abs(dx), Math.abs(dy)];
  if (Math.max(w, h) < least || Math.min(w, h) > Math.max(w, h) * 0.8) return null;
  return w > h ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
}

export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What of the window is free (px): the notes and buttons are beside it, the Hub's buttons over it. */
export function roomOf(width: number, height: number): Room {
  const hub = hubCorner();
  if (height > width)
    return {
      left: 6,
      right: width - 6,
      top: Math.max(hub.height + 44, 104),
      bottom: height - 84,
    };
  const rail = Math.min(250, Math.max(140, width * 0.172));
  return { left: rail + 6, right: width - 8, top: 8, bottom: height - 6 };
}
