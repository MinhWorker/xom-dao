/**
 * The parking lot: what each vehicle can do and what one move brings about. A vehicle runs until something is in
 * its way; one that gets off the lot goes to its owner, if that is the first in the queue, or else to a waiting place.
 */

/** Clockwise from the right, as on screen. */
export const DIRS = ['R', 'D', 'L', 'U'] as const;
export type Dir = (typeof DIRS)[number];
export const turned = (dir: Dir, quarters: number): Dir =>
  DIRS[(DIRS.indexOf(dir) + quarters + 4) % 4] as Dir;

/**
 * `may` goes forwards only, `dap` (a bicycle) any way, `lo` (a cyclo) forwards and back, and `gac` (a loaded
 * three-wheeler) forwards, shoving what is in front of it along.
 */
export const KINDS = ['may', 'dap', 'lo', 'gac'] as const;
export type Kind = (typeof KINDS)[number];
/** Cells from nose to tail. */
export const LENGTH: Record<Kind, number> = { may: 2, dap: 1, lo: 2, gac: 3 };

export interface Vehicle {
  kind: Kind;
  colour: number;
  dir: Dir;
  /** The cell its nose is in at first. */
  nose: number;
  /** Its wheel is chained: it goes nowhere until its owner is first in the queue. */
  locked: boolean;
}

export interface Lot {
  width: number;
  height: number;
  /** Cells nothing stands on: a tree, a post. */
  blocked: boolean[];
  /** Sides nobody gets out by. */
  fences: Dir[];
  vehicles: Vehicle[];
  /** The colours the customers want, first come first. */
  queue: number[];
  /** Waiting places at the kerb. */
  bays: number;
}

export interface Parked {
  /** By vehicle, the cell its nose is in; -1 when it has left the lot. */
  noses: number[];
  /** By waiting place, the vehicle in it, or -1. */
  bays: number[];
  /** Customers gone home so far. */
  served: number;
}

export const parkedAt = (lot: Lot): Parked => ({
  noses: lot.vehicles.map((v) => v.nose),
  bays: new Array<number>(lot.bays).fill(-1),
  served: 0,
});

export const emptied = (lot: Lot, now: Parked) => now.served >= lot.queue.length;

export interface Move {
  vehicle: number;
  dir: Dir;
}

export interface Drive extends Move {
  now: Parked;
  /** Cells it went inside the lot. */
  steps: number;
  /** What it shoved: each moved with it from its step `from` on. */
  shoved: { vehicle: number; from: number }[];
  out: boolean;
  /** The waiting place it took; -1 when it did not have to wait. */
  bay: number;
  /** Who was handed over by this move, in order: customers one after another from the first. */
  handed: number[];
}

/** Why a vehicle does not move: not that way, chained, no room ahead, or no waiting place left. */
export type No = 'way' | 'locked' | 'stuck' | 'full';

/** The ways a vehicle can ever go. */
export function waysOf({ kind, dir }: Vehicle): Dir[] {
  if (kind === 'dap') return [...DIRS];
  return kind === 'lo' ? [dir, turned(dir, 2)] : [dir];
}

/** One cell on from `cell`; -1 when that is off the lot. */
export function next({ width, height }: Lot, cell: number, dir: Dir): number {
  const x = cell % width;
  switch (dir) {
    case 'R':
      return x + 1 < width ? cell + 1 : -1;
    case 'L':
      return x > 0 ? cell - 1 : -1;
    case 'D':
      return cell + width < width * height ? cell + width : -1;
    case 'U':
      return cell - width;
  }
}

const back = ({ width }: Lot, dir: Dir) =>
  dir === 'R' ? -1 : dir === 'L' ? 1 : dir === 'D' ? -width : width;

/** The cells a vehicle takes with its nose in `nose`, nose first. */
export function cellsOf(lot: Lot, { kind, dir }: Vehicle, nose: number): number[] {
  const step = back(lot, dir);
  return Array.from({ length: LENGTH[kind] }, (_, i) => nose + i * step);
}

/** By cell, who stands there; -1 for nobody, -2 for what is blocked. */
export function standing(lot: Lot, noses: readonly number[]): Int8Array {
  const grid = new Int8Array(lot.width * lot.height).fill(-1);
  lot.blocked.forEach((is, i) => {
    if (is) grid[i] = -2;
  });
  lot.vehicles.forEach((v, i) => {
    let cell = noses[i] as number;
    if (cell < 0) return;
    const step = back(lot, v.dir);
    for (let n = LENGTH[v.kind]; n > 0; n--, cell += step) grid[cell] = i;
  });
  return grid;
}

/** Whoever has to go a cell on with `vehicle`, itself included; `null` when one of them cannot. */
function pushed(lot: Lot, grid: Int8Array, noses: number[], vehicle: number, dir: Dir) {
  const all = [vehicle];
  for (let n = 0; n < all.length; n++) {
    const i = all[n] as number;
    const v = lot.vehicles[i] as Vehicle;
    // Chained wheels do not roll, and one load does not shove another.
    if (n > 0 && (v.locked || v.kind === 'gac')) return null;
    for (const cell of cellsOf(lot, v, noses[i] as number)) {
      const to = next(lot, cell, dir);
      if (to < 0) return null;
      const who = grid[to] as number;
      if (who === -2) return null;
      if (who >= 0 && !all.includes(who)) all.push(who);
    }
  }
  return all;
}

export const isLocked = (lot: Lot, now: Parked, vehicle: number) => {
  const v = lot.vehicles[vehicle];
  return !!v?.locked && lot.queue[now.served] !== v.colour;
};

export function drive(
  lot: Lot,
  before: Parked,
  { vehicle, dir }: Move,
  grid = standing(lot, before.noses),
): Drive | No {
  const v = lot.vehicles[vehicle];
  const nose = before.noses[vehicle] ?? -1;
  if (!v || nose < 0 || !waysOf(v).includes(dir)) return 'way';
  if (isLocked(lot, before, vehicle)) return 'locked';
  const noses = before.noses.slice();
  const shoved: Drive['shoved'] = [];
  // The end that goes first.
  const lead = v.kind !== 'dap' && dir !== v.dir ? LENGTH[v.kind] - 1 : 0;
  const step = back(lot, v.dir);
  const ahead = -back(lot, dir);
  let steps = 0;
  let out = false;
  let own = grid;
  for (;;) {
    const front = (noses[vehicle] as number) + lead * step;
    const to = next(lot, front, dir);
    if (to < 0) {
      out = !lot.fences.includes(dir);
      break;
    }
    const who = own[to] as number;
    if (who === -1 || who === vehicle) noses[vehicle] = (noses[vehicle] as number) + ahead;
    else {
      if (v.kind !== 'gac' || who === -2) break;
      const all = pushed(lot, own, noses, vehicle, dir);
      if (!all) break;
      for (const i of all) {
        noses[i] = (noses[i] as number) + ahead;
        if (i !== vehicle && !shoved.some((s) => s.vehicle === i))
          shoved.push({ vehicle: i, from: steps });
      }
      own = standing(lot, noses);
    }
    steps++;
  }
  if (!out)
    return steps
      ? {
          vehicle,
          dir,
          now: { ...before, noses },
          steps,
          shoved,
          out,
          bay: -1,
          handed: [],
        }
      : 'stuck';
  noses[vehicle] = -1;
  const bays = before.bays.slice();
  const handed: number[] = [];
  let bay = -1;
  let { served } = before;
  if (lot.queue[served] === v.colour) {
    handed.push(vehicle);
    served++;
    for (;;) {
      const at = bays.findIndex((i) => i >= 0 && lot.vehicles[i]?.colour === lot.queue[served]);
      if (at < 0) break;
      handed.push(bays[at] as number);
      bays[at] = -1;
      served++;
    }
  } else {
    bay = bays.indexOf(-1);
    if (bay < 0) return 'full';
    bays[bay] = vehicle;
  }
  return { vehicle, dir, now: { noses, bays, served }, steps, shoved, out, bay, handed };
}

/** Everything that can be done now. */
export function drives(lot: Lot, now: Parked): Drive[] {
  const grid = standing(lot, now.noses);
  const out: Drive[] = [];
  lot.vehicles.forEach((v, vehicle) => {
    if ((now.noses[vehicle] as number) < 0) return;
    for (const dir of waysOf(v)) {
      const made = drive(lot, now, { vehicle, dir }, grid);
      if (typeof made !== 'string') out.push(made);
    }
  });
  return out;
}
