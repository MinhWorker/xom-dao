/**
 * Where everything is for a window: the camera's lens, the table's spots (in tiles: a tile is 1
 * wide, x to the right, z towards the viewer, y up) and the player's own tiles and the plates in
 * px. Pure, so tests can check every window shape.
 */
import { type BridgeCorner, hubCorner } from '@xomdao/bridge';

export const TILE_H = 1.36;
export const TILE_D = 0.88;
/** From one tile to the next beside it, and to the next row. */
const STEP = 1.05;
const ROW = 1.43;
export const CONSOLE = 1.55;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface Spot3 {
  x: number;
  y: number;
  z: number;
  scale: number;
  /** flat: face up; down: face down; stand: upright, its back to the table. */
  lie: 'flat' | 'down' | 'stand';
  yaw: number;
}

/** The camera: looking down at the table by `PITCH`, its centre shifted to where the table goes. */
export class Eye {
  static readonly PITCH = 1.08;
  readonly sin = Math.sin(Eye.PITCH);
  readonly cos = Math.cos(Eye.PITCH);
  constructor(
    readonly width: number,
    readonly height: number,
    /** Focal length in px. */
    readonly focal: number,
    readonly distance: number,
    readonly cx: number,
    readonly cy: number,
  ) {}

  /** A point of the table on screen, and how far from the camera it is. */
  project(x: number, y: number, z: number) {
    const dy = y - this.distance * this.sin;
    const dz = z - this.distance * this.cos;
    const depth = -dy * this.sin - dz * this.cos;
    const up = dy * this.cos - dz * this.sin;
    return {
      x: this.cx + (x / depth) * this.focal,
      y: this.cy - (up / depth) * this.focal,
      depth,
    };
  }

  /** The point `depth` from the camera that shows at a point of the screen. */
  unproject(px: number, py: number, depth: number) {
    const a = ((px - this.cx) / this.focal) * depth;
    const b = (-(py - this.cy) / this.focal) * depth;
    return {
      x: a,
      y: this.distance * this.sin - this.sin * depth + b * this.cos,
      z: this.distance * this.cos - this.cos * depth - b * this.sin,
    };
  }
}

/** How the discards are laid: near and far rows, and the blocks at the sides. */
interface Plan {
  across: number;
  rows: number;
  columns: number;
  down: number;
}

export interface TableLayout {
  eye: Eye;
  tall: boolean;
  size: 'small' | 'mid' | 'large';
  plan: Plan;
  /** Half the felt. */
  half: { x: number; z: number };
  /** The player's tiles (px): width of one, where the row starts and its top. */
  rack: { w: number; x: number; right: number; top: number; rows: number };
  /** Near, right, far, left. */
  plates: Box[];
  info: Point;
  /** The right bottom corner of the buttons, and how wide they may be. */
  actions: { right: number; bottom: number; width: number };
}

const PLANS: Record<'wide' | 'tall', Plan[]> = {
  wide: [
    { across: 10, rows: 2, columns: 3, down: 6 },
    { across: 8, rows: 2, columns: 3, down: 6 },
  ],
  tall: [{ across: 6, rows: 3, columns: 2, down: 8 }],
};
const FAR_SCALE = 0.82;

const edges = (p: Plan) => {
  const near = CONSOLE + 0.15 + p.rows * ROW;
  const inner = (p.across * STEP) / 2 + 0.22;
  const side = inner + p.columns * STEP;
  return { near, inner, side, x: side + 1.05, back: near + 1.15 };
};
const sideScale = (p: Plan) => Math.min(FAR_SCALE, (edges(p).near + edges(p).back) / 15.6);

/** Grows a plan to hold `most` discards per side: near, right, far, left. */
const grown = (p: Plan, most: readonly number[]): Plan => ({
  ...p,
  rows: Math.max(p.rows, Math.ceil(Math.max(most[0] ?? 0, most[2] ?? 0) / p.across)),
  columns: Math.max(p.columns, Math.ceil(Math.max(most[1] ?? 0, most[3] ?? 0) / p.down)),
});

/** The lens that shows the whole plan in a box of the window. */
function lensFor(p: Plan, box: Box, width: number, height: number) {
  const e = edges(p);
  const focal = 2.1 * Math.max(height, width * 0.6);
  const bounds = (d: number) => {
    const eye = new Eye(width, height, focal, d, 0, 0);
    const points = [
      eye.project(-e.x, 0, e.near),
      eye.project(e.x, 0, e.near),
      eye.project(-e.x, 0.9, -e.back),
      eye.project(e.x, 1.15, -e.back),
    ];
    const xs = points.map((q) => q.x);
    const ys = points.map((q) => q.y);
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  };
  let lo = 8;
  let hi = 200;
  for (let i = 0; i < 40; i++) {
    const d = (lo + hi) / 2;
    const b = bounds(d);
    if (b.right - b.left > box.w || b.bottom - b.top > box.h) lo = d;
    else hi = d;
  }
  const b = bounds(hi);
  return new Eye(
    width,
    height,
    focal,
    hi,
    box.x + box.w / 2 - (b.left + b.right) / 2,
    box.y + box.h / 2 - (b.top + b.bottom) / 2,
  );
}

/** `most`: how many discards each side has, from the viewer round to the left. */
export function layoutTable(
  width: number,
  height: number,
  most: readonly number[] = [],
  hub: BridgeCorner = hubCorner(),
): TableLayout {
  const tall = height > width * 1.05;
  const least = Math.min(width, height);
  const size = least < 480 ? 'small' : least < 800 ? 'mid' : 'large';
  const edge = { small: 8, mid: 12, large: 20 }[size];
  const plateH = { small: 42, mid: 54, large: 66 }[size];
  if (tall) {
    const w = Math.min((width - 2 * edge) / 7.4, (height * 0.1) / TILE_H, 120);
    const rowH = w * TILE_H + 5;
    const top = height - edge - 2 * rowH;
    const bar = plateH + 14;
    const across = (width - 2 * edge - 12) / 3;
    const row = Math.max(edge + 44, hub.height + 4);
    const box = {
      x: 4,
      y: row + plateH + 8,
      w: width - 8,
      h: top - w * 0.2 - bar - row - plateH - 16,
    };
    const plan = grown(PLANS.tall[0] as Plan, most);
    const span = 7.35 * w;
    const x = (width - span) / 2;
    return {
      eye: lensFor(plan, box, width, height),
      tall,
      size,
      plan,
      half: { x: edges(plan).x + 1.2, z: edges(plan).back + 1 },
      rack: { w, x, right: x + span, top, rows: 2 },
      plates: [
        { x: edge, y: top - w * 0.2 - plateH - 4, w: Math.min(across, 200), h: plateH },
        { x: width - edge - across, y: row, w: across, h: plateH },
        { x: edge + across + 6, y: row, w: across, h: plateH },
        { x: edge, y: row, w: across, h: plateH },
      ],
      info: { x: edge, y: edge },
      actions: {
        right: width - edge,
        bottom: top - w * 0.2 - 4,
        width: width - 2 * edge,
      },
    };
  }
  const w = Math.min((width - 2 * edge) / 14.8, (height * 0.185) / TILE_H, 150);
  const top = height - Math.max(6, edge * 0.7) - w * TILE_H;
  const plateW = Math.min(150, Math.max(70, width * 0.108));
  const tallPlate = plateH + { small: 34, mid: 44, large: 58 }[size];
  const margin = plateW + edge + 6;
  const box = { x: margin, y: edge * 0.6, w: width - 2 * margin, h: top - w * 0.2 - edge * 0.6 };
  const fits = PLANS.wide.map((p) => {
    const plan = grown(p, most);
    return { plan, eye: lensFor(plan, box, width, height) };
  });
  const best = fits.reduce((a, b) => (b.eye.distance < a.eye.distance * 0.97 ? b : a));
  const { plan, eye } = best;
  const e = edges(plan);
  const farRight = eye.project((14.9 * FAR_SCALE) / 2, 1, -e.back + 0.5).x;
  // Between the far tiles and the Hub's buttons, or under these where that is too narrow.
  const room = width - hub.width - 4 - farRight - 8;
  const beside = room >= plateW * 1.3;
  const wall = eye.project(e.side + 1.1, 1, -e.back + 1.5).x + 6;
  const farW = Math.min(plateW * 1.5, beside ? room : Math.max(plateW, width - edge - wall));
  const far = beside
    ? { x: width - hub.width - 4 - farW, y: edge }
    : { x: width - edge - farW, y: hub.height + 4 };
  const middle = eye.project(0, 0, 0).y;
  const span = 14.6 * w;
  const x = (width - span) / 2;
  const mineY = top - w * 0.2 - 4 - tallPlate;
  const sideY = Math.max(
    hub.height + 4,
    Math.min(middle - tallPlate / 2, mineY - tallPlate - { small: 24, mid: 30, large: 38 }[size]),
  );
  const rightY = beside ? sideY : Math.max(sideY, far.y + plateH + 6);
  return {
    eye,
    tall,
    size,
    plan,
    half: { x: e.x + 1.4, z: e.back + 1 },
    rack: { w, x, right: x + span, top, rows: 1 },
    plates: [
      { x: edge, y: mineY, w: plateW, h: tallPlate },
      { x: width - edge - plateW, y: rightY, w: plateW, h: tallPlate },
      { ...far, w: farW, h: plateH },
      { x: edge, y: sideY, w: plateW, h: tallPlate },
    ],
    info: { x: edge, y: edge },
    actions: { right: width - edge, bottom: top - w * 0.2 - 4, width: width - plateW - 3 * edge },
  };
}

/** Where a side's `i`th discard lies; all face the viewer, so everyone's can be read. */
export function discardSpot(plan: Plan, side: number, i: number): Spot3 {
  const e = edges(plan);
  const flat = { y: TILE_D / 2, scale: 1, lie: 'flat' as const, yaw: 0 };
  if (side % 2 === 0) {
    const row = Math.floor(i / plan.across);
    const x = ((i % plan.across) - (plan.across - 1) / 2) * STEP;
    const first = CONSOLE + 0.15 + ROW / 2;
    const z = side === 0 ? first + row * ROW : -first - (plan.rows - 1 - row) * ROW;
    return { ...flat, x, z };
  }
  const column = i % plan.columns;
  const z = (Math.floor(i / plan.columns) - (plan.down - 1) / 2) * ROW;
  const x = side === 1 ? e.inner + (column + 0.5) * STEP : -e.side + (column + 0.5) * STEP;
  return { ...flat, x, z };
}

/** Another seat's line of tiles: its concealed ones (standing, or shown face up) and its melds. */
export function seatLine(
  plan: Plan,
  side: number,
  concealed: number,
  apart: boolean,
  shown: boolean,
  melds: readonly number[],
): { concealed: Spot3[]; melds: Spot3[][] } {
  const e = edges(plan);
  const scale = side === 2 ? FAR_SCALE : sideScale(plan);
  const gap = 0.35;
  const last = apart ? 0.35 : 0;
  const length = concealed * 1.02 + last + melds.length * (3 * 1.02 + gap);
  const place = (along: number, lie: 'flat' | 'stand', level = 0): Spot3 => {
    const t = (along - length / 2) * scale;
    const y = ((lie === 'flat' ? TILE_D / 2 : TILE_H / 2) + level * TILE_D) * scale;
    if (side === 2)
      return { x: t, y, z: -e.back + 0.55, scale, lie, yaw: lie === 'flat' ? 0 : Math.PI };
    const middle = (e.near - e.back) / 2 + 0.3;
    const right = side === 1;
    return {
      x: (right ? 1 : -1) * (e.side + 0.62),
      y,
      z: middle + t,
      scale,
      lie,
      yaw: right ? Math.PI / 2 : -Math.PI / 2,
    };
  };
  const lie = shown ? 'flat' : 'stand';
  let at = 0;
  const out: { concealed: Spot3[]; melds: Spot3[][] } = { concealed: [], melds: [] };
  for (let i = 0; i < concealed; i++) {
    if (apart && i === concealed - 1) at += last;
    out.concealed.push(place(at + 0.51, lie));
    at += 1.02;
  }
  for (const size of melds) {
    at += gap;
    const start = at;
    out.melds.push(
      Array.from({ length: size }, (_, i) =>
        i === 3 ? place(start + 1.53, 'flat', 1) : place(start + 0.51 + i * 1.02, 'flat'),
      ),
    );
    at += 3 * 1.02;
  }
  return out;
}

/** A tile that faces the viewer: its middle and width in px. */
export interface NearSpot {
  px: number;
  py: number;
  w: number;
  /** How many tiles it lies on. */
  level: number;
}

/** The player's tiles along the bottom, the one just drawn apart, and their melds on the right. */
export function rackSpots(
  layout: TableLayout,
  concealed: number,
  apart: boolean,
  melds: readonly number[],
): { concealed: NearSpot[]; melds: NearSpot[][] } {
  const { rack } = layout;
  const { w } = rack;
  const rowH = w * TILE_H + 5;
  const out: { concealed: NearSpot[]; melds: NearSpot[][] } = { concealed: [], melds: [] };
  const split = rack.rows === 2 && concealed > 7 ? concealed - 7 : 0;
  // Two rows: the first (upper) one holds what doesn't fit below, and the melds.
  const upper = rack.rows === 2 ? split : 0;
  const own = rack.rows === 2 ? upper : concealed;
  const room = rack.right - rack.x - own * w - (rack.rows === 1 && apart ? w * 0.3 : 0);
  const need = melds.length * 3.2;
  const m = need ? Math.min(w * 0.8, (room - w * 0.1) / need) : 0;
  const wide = need * m;
  const start =
    rack.rows === 1
      ? rack.x + Math.max(0, (rack.right - rack.x - own * w - wide) / 2 - w * 0.4)
      : rack.x;
  const left = melds.length || rack.rows === 2 ? (rack.rows === 1 ? rack.x : start) : start;
  for (let i = 0; i < concealed; i++) {
    const low = rack.rows === 1 || i >= upper;
    const at = low && rack.rows === 2 ? i - upper : i;
    const last = apart && i === concealed - 1 ? w * 0.3 : 0;
    out.concealed.push({
      px: left + (at + 0.5) * w + last,
      py: rack.top + (w * TILE_H) / 2 + (rack.rows === 2 && low ? rowH : 0),
      w: w * 0.985,
      level: 0,
    });
  }
  let x = rack.right - wide;
  const bottom = rack.top + w * TILE_H;
  for (const size of melds) {
    x += 0.2 * m;
    const from = x;
    out.melds.push(
      Array.from({ length: size }, (_, i) => ({
        px: from + (i === 3 ? 1.5 : i + 0.5) * m,
        py: bottom - (m * TILE_H) / 2 - (i === 3 ? m * 0.32 : 0),
        w: m * 0.985,
        level: i === 3 ? 1 : 0,
      })),
    );
    x += 3 * m;
  }
  return out;
}
