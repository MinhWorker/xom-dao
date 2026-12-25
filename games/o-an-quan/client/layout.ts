/** Where everything lies on the ground, in CSS px: the board's squares and the stones in them. */
import { ROW } from '../server/game/model.js';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Layout {
  board: Rect;
  /** A square's width and height; a mandarin's is as wide and two high. */
  cw: number;
  ch: number;
  /** The radius of a stone and of a mandarin. */
  stone: number;
  quan: number;
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Stones in one layer of a square; more lie on top of them. */
export const LAYER = 13;

/**
 * Places are squares as a viewer sees them: 0 to 4 along the bottom from the left, 5 the right
 * end, 6 to 10 along the top from the right and 11 the left end. The viewer's own row is the
 * bottom one, so players[1] sees the ring turned half round.
 */
export const placeOf = (square: number, side: 0 | 1) => (square + side * 6) % 12;
export const squareOf = placeOf;

export function layOut(region: Rect): Layout {
  const ch = Math.min(region.height / 2, (region.width / 7) * 2);
  const cw = Math.min(region.width / 7, ch * 1.3);
  const board = {
    width: cw * 7,
    height: ch * 2,
    x: region.x + (region.width - cw * 7) / 2,
    y: region.y + (region.height - ch * 2) / 2,
  };
  const stone = Math.min(cw, ch * 0.95) * 0.132;
  return { board, cw, ch, stone, quan: stone * 1.8 };
}

/** The middle of a place: of the five in a row, or of the half round at an end. */
export function centre({ board, cw, ch }: Layout, place: number): Point {
  const { x, y } = board;
  if (place === 5) return { x: x + cw * 6.45, y: y + ch };
  if (place === 11) return { x: x + cw * 0.55, y: y + ch };
  return place < ROW
    ? { x: x + cw * (place + 1.5), y: y + ch * 1.5 }
    : { x: x + cw * (11.5 - place), y: y + ch * 0.5 };
}

/** The place at a point of the window, or null. */
export function placeAt({ board, cw, ch }: Layout, { x, y }: Point): number | null {
  const col = (x - board.x) / cw;
  const row = (y - board.y) / ch;
  if (row < 0 || row >= 2 || col < 0 || col >= 7) return null;
  if (col < 1) return Math.hypot(1 - col, row - 1) <= 1 ? 11 : null;
  if (col >= 6) return Math.hypot(col - 6, row - 1) <= 1 ? 5 : null;
  return row >= 1 ? Math.floor(col) - 1 : 11 - Math.floor(col);
}

/** Where the `slot`th stone of a place lies, and how high up the heap. */
export function spot(layout: Layout, place: number, slot: number): Point & { h: number } {
  const { cw, ch, stone } = layout;
  const mid = centre(layout, place);
  const layer = Math.floor(slot / LAYER);
  const n = slot % LAYER;
  const angle = n * GOLDEN + layer * 1.1 + place * 0.9;
  if (place === 5 || place === 11) {
    // Around the mandarin, whether it is still there or not.
    const reach = 0.84 + 0.13 * ((n * 7) % 3);
    const turn = (n / LAYER) * 2 * Math.PI + layer * 0.24 + 0.3;
    return {
      x: mid.x + Math.cos(turn) * cw * 0.3 * reach,
      y: mid.y + Math.sin(turn) * Math.min(ch * 0.55, cw * 0.62) * reach,
      h: layer * stone * 0.7,
    };
  }
  const out = Math.sqrt((n + 0.35) / LAYER) * (1 - layer * 0.18);
  return {
    x: mid.x + Math.cos(angle) * out * cw * 0.36,
    y: mid.y + Math.sin(angle) * out * Math.min(ch * 0.34, cw * 0.46),
    h: layer * stone * 0.7,
  };
}

/** Where the `slot`th stone (or mandarin) a player took lies on their leaf. */
export function pileSpot(leaf: Rect, layout: Layout, slot: number, quan: boolean): Point {
  const { stone } = layout;
  const big = layout.quan * PILE_SCALE;
  const mid = leaf.y + leaf.height / 2;
  if (quan) return { x: leaf.x + leaf.width * 0.13 + big * (0.6 + slot * 2.1), y: mid };
  const left = leaf.x + leaf.width * 0.13 + big * 4.6;
  const right = leaf.x + leaf.width * 0.9;
  const r = stone * PILE_SCALE;
  const rows = Math.max(1, Math.floor((leaf.height * 0.72) / (r * 1.7)));
  const cols = Math.max(1, Math.floor((right - left) / (r * 1.75)));
  const col = Math.floor(slot / rows) % cols;
  const row = slot % rows;
  const jitter = (k: number) => (((slot * k) % 11) / 11 - 0.5) * r * 0.7;
  return {
    x: left + (col + 0.5) * r * 1.75 + jitter(7),
    y: mid + (row - (rows - 1) / 2) * r * 1.7 + jitter(5),
  };
}

/** Taken stones lie a little smaller than those on the board. */
export const PILE_SCALE = 0.8;
