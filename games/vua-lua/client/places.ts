/** Where everything stands in the world, in px at zoom 1, and what a tap there means. Pure. */
import { FIELD } from '../server/game/tuning.js';
import type { BuildingId } from './buildings.js';
import { isoX, isoY, UNIT } from './iso.js';

/** A plot is `SIDE` units across, with a dyke between it and the next. */
export const SIDE = 2;
export const STEP = 2.28;
export const PLOT_W = SIDE * UNIT;

export interface Spot {
  x: number;
  y: number;
}

/** The middle of a plot; four to a row, the first at the back. */
export function plotAt(index: number): Spot {
  const u = (index % 4) * STEP + SIDE / 2;
  const v = Math.floor(index / 4) * STEP + SIDE / 2;
  return { x: isoX(u, v), y: isoY(u, v) };
}

const LOT = 3.72;
const VILLAGE: Spot = { x: 800, y: 24 };
const LOTS: Record<BuildingId, readonly [number, number]> = {
  nha: [0, 0],
  kho: [1, 0],
  'nha-xay': [2, 0],
  'lo-ruou': [3, 0],
  'san-phoi': [0, 1],
  bep: [1, 1],
  'coi-bot': [2, 1],
  'lo-banh': [3, 1],
  'chuong-vit': [0, 2],
  'nha-nam': [1, 2],
  cho: [2, 2],
};
export const BUILDING_IDS = Object.keys(LOTS) as BuildingId[];

export function buildingAt(id: BuildingId): Spot {
  const [a, b] = LOTS[id];
  return { x: VILLAGE.x + isoX(a * LOT, b * LOT), y: VILLAGE.y + isoY(a * LOT, b * LOT) };
}
/** The empty twelfth lot: trees and the landing. */
export const CORNER: Spot = {
  x: VILLAGE.x + isoX(3 * LOT, 2 * LOT),
  y: VILLAGE.y + isoY(3 * LOT, 2 * LOT),
};
export const BANYAN: Spot = { x: CORNER.x - 16, y: CORNER.y + 32 };
/** Where the first of the waiting customers stands, beside the market stall. */
export const GUESTS: Spot = { x: buildingAt('cho').x - 118, y: buildingAt('cho').y + 6 };

/** The whole painted world. */
export const WORLD = { left: -620, top: -330, right: 1780, bottom: 560 };

/** What each view must show, tops of roofs and crops included. */
export const VIEWS = {
  ruong: { left: -300, right: 300, top: -46, bottom: 308 },
  lang: { left: 484, right: 1236, top: -84, bottom: 352 },
} as const;
export type View = keyof typeof VIEWS;

/** Whether a point is on the diamond `half` wide each way around a spot. */
const onDiamond = (dx: number, dy: number, half: number) =>
  Math.abs(dx) / half + Math.abs(dy) / (half / 2) <= 1;

export type Target = { plot: number } | { building: BuildingId } | null;

/** What stands at a point of the world. `plots` is how many are owned; the next one can be bought. */
export function hit(x: number, y: number, plots: number): Target {
  for (let i = Math.min(plots, FIELD.plots - 1); i >= 0; i--) {
    const at = plotAt(i);
    if (onDiamond(x - at.x, y - at.y, PLOT_W * 1.1)) return { plot: i };
  }
  let best: BuildingId | null = null;
  let near = 1;
  for (const id of BUILDING_IDS) {
    const at = buildingAt(id);
    const d = Math.max(Math.abs(x - at.x) / 84, Math.abs(y - at.y + 22) / 62);
    if (d < near) {
      near = d;
      best = id;
    }
  }
  return best && { building: best };
}

export interface Camera {
  scale: number;
  /** The world point at the window's top left. */
  x: number;
  y: number;
}

/** A spot is looked at from nearer than its whole view, and from at least this near. */
const NEAR = 1.05;

/** The camera that fits a view into the free part of the window, or comes near one spot of it. */
export function cameraOf(
  view: View,
  free: { left: number; right: number; top: number; bottom: number },
  focus: Spot | null = null,
): Camera {
  const box = VIEWS[view];
  const w = free.right - free.left;
  const h = free.bottom - free.top;
  const fit = Math.max(0.42, Math.min(2.2, w / (box.right - box.left), h / (box.bottom - box.top)));
  if (focus) {
    const near = Math.min(2.2, Math.max(NEAR, fit * 1.3));
    return {
      scale: near,
      x: focus.x - (free.left + w / 2) / near,
      y: focus.y - 14 - (free.top + h / 2) / near,
    };
  }
  const scale = fit;
  return {
    scale,
    x: (box.left + box.right) / 2 - (free.left + w / 2) / scale,
    y: (box.top + box.bottom) / 2 - (free.top + h / 2) / scale,
  };
}
