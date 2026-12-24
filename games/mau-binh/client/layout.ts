/** Where everything lies, for a window's shape: the cards on the mat in card widths, the players'
 * plates on the screen in pixels. The eye never moves, so both are worked out here, once. */
import { type BridgeCorner, hubCorner } from '@xomdao/bridge';

/** A card, and how thick it is drawn. */
export const CARD_W = 1;
export const CARD_H = 1.4;
export const CARD_T = 0.012;
/** The mat is a rectangle with round corners: |x/a|^n + |z/b|^n = 1. */
export const ROUND = 9;
export const FRAME = 0.55;
const FOV = 24;
const PITCH = 75;
/** How many card widths of the mat the window shows from top to bottom. */
const DEEP = 10;

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The camera: it looks at the middle of the mat, from in front of it and high above. */
export class Eye {
  readonly fov = FOV;
  /** Where it is, straight behind the middle. */
  readonly y: number;
  readonly z: number;
  private readonly sin: number;
  private readonly cos: number;
  private readonly tan = Math.tan((FOV * Math.PI) / 360);

  constructor(
    readonly w: number,
    readonly h: number,
    pitch = PITCH,
    deep = DEEP,
  ) {
    this.sin = Math.sin((pitch * Math.PI) / 180);
    this.cos = Math.cos((pitch * Math.PI) / 180);
    const away = deep / 2 / this.tan;
    this.y = away * this.sin;
    this.z = away * this.cos;
  }

  /** A point over the mat, on the screen. */
  screen(x: number, z: number, y = 0): Point {
    const [dy, dz] = [y - this.y, z - this.z];
    const k = this.h / 2 / this.tan / -(dy * this.sin + dz * this.cos);
    return { x: this.w / 2 + x * k, y: this.h / 2 - (dy * this.cos - dz * this.sin) * k };
  }

  /** The point of the mat under a point of the screen. */
  ground(px: number, py: number) {
    const u = ((px - this.w / 2) * 2 * this.tan) / this.h;
    const v = ((this.h / 2 - py) * 2 * this.tan) / this.h;
    const k = this.y / (this.sin - v * this.cos);
    return { x: u * k, z: this.z - (this.cos + v * this.sin) * k };
  }

  /** How many pixels wide a card lying at `z` is. */
  unit(z: number) {
    return this.screen(1, z).x - this.screen(0, z).x;
  }
}

/** Thirteen cards in three rows, chi 1 nearest: `x`, `z` is the middle of chi 2. */
export interface Block {
  x: number;
  z: number;
  scale: number;
  /** From card to card and from row to row, in the cards' own widths. */
  gap: number;
  pitch: number;
}

export const ROWS = [5, 5, 3] as const;
/** A card's place among the 13: chi 1 is 0–4, chi 2 5–9, chi 3 10–12. */
export const slotOf = (row: number, i: number) => row * 5 + i;
export const rowOf = (slot: number) => Math.min(2, Math.floor(slot / 5));

/** Where a card of a block lies, and how high what is under it is. */
export function cardSpot(block: Block, slot: number) {
  const row = rowOf(slot);
  const i = slot - row * 5;
  return {
    x: block.x + (i - ((ROWS[row] as number) - 1) / 2) * block.gap * block.scale,
    z: block.z + (1 - row) * block.pitch * block.scale,
    bed: CARD_T * (1 + i + (2 - row) * 6),
    scale: block.scale,
  };
}

/** The largest block that fits a part of the screen, in its middle. */
export function fitBlock(eye: Eye, box: Rect, gap: number, pitch: number, most = Infinity): Block {
  const midX = (box.left + box.right) / 2;
  const top = eye.ground(midX, box.top).z;
  const bottom = eye.ground(midX, box.bottom).z;
  const deep = CARD_H + 2 * pitch;
  const wide = 4 * gap + 1;
  const scale = Math.min(
    (bottom - top) / deep,
    (box.right - box.left) / eye.unit(bottom) / wide,
    most / eye.unit((top + bottom) / 2),
  );
  const z = (top + bottom) / 2;
  return { x: (midX - eye.w / 2) / eye.unit(z), z, scale, gap, pitch };
}

/** The part of the screen one row covers (or the whole block). */
export function rowBox(eye: Eye, block: Block, row?: number): Rect {
  if (row === undefined) {
    const [near, mid, far] = [0, 1, 2].map((r) => rowBox(eye, block, r)) as [Rect, Rect, Rect];
    return {
      left: Math.min(near.left, mid.left),
      right: Math.max(near.right, mid.right),
      top: far.top,
      bottom: near.bottom,
    };
  }
  const z = block.z + (1 - row) * block.pitch * block.scale;
  const half = ((((ROWS[row] as number) - 1) * block.gap + 1) * block.scale) / 2;
  const deep = (CARD_H * block.scale) / 2;
  const far = [eye.screen(block.x - half, z - deep), eye.screen(block.x + half, z - deep)] as const;
  const near = [
    eye.screen(block.x - half, z + deep),
    eye.screen(block.x + half, z + deep),
  ] as const;
  return {
    left: Math.min(far[0].x, near[0].x),
    right: Math.max(far[1].x, near[1].x),
    top: far[0].y,
    bottom: near[0].y,
  };
}

export type Side = 'near' | 'right' | 'far' | 'left';

export interface SeatSpot {
  side: Side;
  /** Its cards on the mat. */
  block: Block;
  /** Beyond the mat's edge, where its cards are while in its hand. */
  home: { x: number; z: number };
  /** The corner of its plate while the player arranges, and while all look at the mat. */
  aside: Point;
  plate: Point;
}

export interface TableLayout {
  eye: Eye;
  /** Half the mat's width and depth. */
  a: number;
  b: number;
  /** Taller than wide. */
  tall: boolean;
  /** How large the screen's furniture is. */
  size: 'small' | 'mid' | 'large';
  plate: { w: number; h: number };
  /** The player's cards while they arrange them. */
  hand: Block;
  seats: SeatSpot[];
  deck: { x: number; z: number };
}

/** How large a plate, the bar of the round and clock, the buttons and a chi's name are. */
export const FURNITURE = {
  small: { plate: { w: 128, h: 44 }, bar: 36, edge: 8, buttons: 112, tag: 96 },
  mid: { plate: { w: 160, h: 54 }, bar: 40, edge: 14, buttons: 150, tag: 116 },
  large: { plate: { w: 204, h: 68 }, bar: 48, edge: 20, buttons: 190, tag: 150 },
} as const;
/** A row that steps forward grows by this much of its width on each side. */
const STEP = 0.075;
/** A hand's name hangs this far under its row. */
const TAG = 11;

/** The table for a window `w` by `h` with `count` seats; `viewer` sits nearest and the next to
 * play is on their right. */
export function layoutTable(
  w: number,
  h: number,
  count: number,
  viewer: number,
  hub: BridgeCorner = hubCorner(),
): TableLayout {
  const eye = new Eye(w, h);
  const tall = w < h;
  const size = Math.min(w, h) <= 430 ? 'small' : Math.min(w, h) < 860 ? 'mid' : 'large';
  const { bar, edge, buttons, tag } = FURNITURE[size];
  const { h: high, w: long } = FURNITURE[size].plate;
  // Upright, the others' three plates share one line.
  const plate = { w: tall ? Math.min(long, (w - 2 * edge - 12) / 3) : long, h: high };
  const sides: Side[] =
    count === 2
      ? ['near', 'far']
      : count === 3
        ? ['near', 'right', 'left']
        : ['near', 'right', 'far', 'left'];
  // Side by side, cards need show only the corner with their number.
  const [gap, pitch] = [count === 2 ? 1.04 : 0.7, 0.92];
  const under = edge + bar + 8;
  const blocks = {} as Record<Side, Block>;
  const plates = {} as Record<Side, Point>;
  let hand: Block;
  const mine = { x: edge, y: h - edge - plate.h };

  if (tall) {
    const column = (w - 3 * edge) / 2;
    const foot = h - edge - plate.h - 18;
    const card = Math.min(column / 4.3, h * 0.062);
    const deep = card * (CARD_H + 2 * pitch);
    const rowsOf = (sides.includes('far') ? 1 : 0) + (sides.includes('left') ? 1 : 0);
    const room = (foot - under - rowsOf * (plate.h + 30)) / (rowsOf + 1.55);
    const part = Math.min(deep, room);
    let y = under;
    if (sides.includes('far')) {
      plates.far = { x: (w - plate.w) / 2, y };
      y += plate.h + 6;
      const half = (count === 2 ? w - 2 * edge : column) / 2;
      blocks.far = fitBlock(
        eye,
        { left: w / 2 - half, right: w / 2 + half, top: y, bottom: y + part },
        gap,
        pitch,
      );
      y += part + 24;
    }
    if (sides.includes('left')) {
      plates.left = { x: edge, y };
      plates.right = { x: w - edge - plate.w, y };
      y += plate.h + 6;
      const box = { top: y, bottom: y + part };
      const inset = Math.max(edge, column * STEP);
      blocks.left = fitBlock(eye, { ...box, left: inset, right: edge + column }, gap, pitch);
      blocks.right = fitBlock(
        eye,
        { ...box, left: w - edge - column, right: w - inset },
        gap,
        pitch,
      );
      y += part + 24;
    }
    blocks.near = fitBlock(
      eye,
      { left: edge, right: w - edge, top: y, bottom: foot },
      gap,
      pitch,
      w / 4,
    );
    hand = fitBlock(
      eye,
      { left: edge, right: w - edge, top: under + plate.h + 16, bottom: foot - 40 },
      1.03,
      1.72,
    );
  } else {
    const split = h * 0.47;
    const bottom = h - edge - TAG;
    blocks.near = fitBlock(eye, { left: w * 0.2, right: w * 0.8, top: split, bottom }, gap, pitch);
    const near = rowBox(eye, blocks.near);
    const far = { left: w * 0.25, right: w * 0.75, top: edge, bottom: split - TAG - 8 };
    blocks.far = fitBlock(eye, far, gap, pitch);
    const top = rowBox(eye, blocks.far);
    // Beside its cards, or under the Hub's buttons where these leave it no room.
    const beyond = top.right + 12;
    const beside = beyond + plate.w <= w - hub.width - 4;
    plates.far = beside
      ? { x: beyond, y: edge }
      : { x: w - edge - plate.w, y: Math.max(edge, hub.height + 4) };
    const meets = sides.includes('far') && plates.far.x + plate.w > w - edge - plate.w - 6;
    const over = Math.max(under, hub.height + 4, meets ? plates.far.y + plate.h + 8 : 0);
    const start = over + plate.h + 6;
    const deep = Math.min(
      (split - TAG - 8 - edge) * (count === 3 ? 1.2 : 1),
      mine.y - TAG - 10 - start,
    );
    const column = near.left - tag - edge;
    const box = { top: start, bottom: start + deep };
    const left = fitBlock(eye, { ...box, left: edge, right: edge + column }, gap, pitch);
    // Hard against the window's edge, under its plate, but for the room a row takes to step out.
    const reach = rowBox(eye, left);
    const slack = reach.left - Math.max(edge, (reach.right - reach.left) * STEP);
    left.x -= slack / eye.unit(left.z);
    blocks.left = left;
    blocks.right = { ...left, x: -left.x };
    plates.left = { x: edge, y: over };
    plates.right = { x: w - edge - plate.w, y: over };
    hand = fitBlock(
      eye,
      {
        left: edge + plate.w + 14,
        right: w - Math.max(edge + buttons + 14, hub.width + 4),
        top: edge + 3,
        bottom: bottom - 1,
      },
      1.04,
      1.46,
    );
  }
  plates.near = mine;

  const [a, b] = [(eye.w / eye.h) * (DEEP / 2) * 0.985, (DEEP / 2) * 0.985];
  const seats = Array.from({ length: count }, (_, seat): SeatSpot => {
    const turn = (seat - viewer + count) % count;
    const side = sides[turn] as Side;
    const block = blocks[side];
    const out = 1.6;
    const home =
      side === 'near'
        ? { x: 0, z: b + out }
        : side === 'far'
          ? { x: 0, z: -b - out }
          : { x: (side === 'left' ? -1 : 1) * (a + out), z: block.z };
    const k = turn - 1;
    const aside =
      side === 'near'
        ? mine
        : tall
          ? { x: edge + k * (plate.w + 6), y: under }
          : { x: edge, y: under + k * (plate.h + 8) };
    return { side, block, home, aside, plate: plates[side] };
  });
  return { eye, a, b, tall, size, plate, hand, seats, deck: eye.ground(w / 2, h * 0.46) };
}

/** Moves labels up or down, each as little as it takes, until none that meet side to side come
 * closer than `apart` from middle to middle. Returns their heights. */
export function spread(
  labels: readonly { left: number; right: number; y: number }[],
  apart: number,
) {
  const ys = labels.map((l) => l.y);
  for (let round = 0; round < 24; round++) {
    let still = true;
    for (const [i, a] of labels.entries())
      for (const [j, b] of labels.entries()) {
        if (j <= i || a.right <= b.left || b.right <= a.left) continue;
        const [ya, yb] = [ys[i] as number, ys[j] as number];
        const short = apart - Math.abs(ya - yb);
        if (short <= 0.5) continue;
        still = false;
        const way = ya < yb || (ya === yb && a.y <= b.y) ? 1 : -1;
        ys[i] = ya - (way * short) / 2;
        ys[j] = yb + (way * short) / 2;
      }
    if (still) break;
  }
  return ys;
}

/** The mat's edge at an angle (0: nearest the viewer), `out` beyond it. */
export function edgeAt(a: number, b: number, angle: number, out = 0) {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const p = 2 / ROUND;
  const x = Math.sign(s) * Math.abs(s) ** p * a;
  const z = Math.sign(c) * Math.abs(c) ** p * b;
  if (!out) return { x, z };
  const nx = Math.sign(s) * Math.abs(s) ** (2 - p) * b;
  const nz = Math.sign(c) * Math.abs(c) ** (2 - p) * a;
  const n = Math.hypot(nx, nz) || 1;
  return { x: x + (nx / n) * out, z: z + (nz / n) * out };
}
