/**
 * Where everything sits on the 15 × 15 cross-shaped board, in grid cells (x right, y down,
 * 0–14). Red's corner is the top-left; each next colour is the last turned a quarter clockwise.
 */
import { GATE, HOME, STABLE, TRACK } from '../server/game/model.js';

export const GRID = 15;

export interface Cell {
  x: number;
  y: number;
}

/** A quarter turn clockwise about the board's centre. */
export const turnCell = ({ x, y }: Cell, quarters: number): Cell => {
  let c = { x, y };
  for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) c = { x: GRID - 1 - c.y, y: c.x };
  return c;
};

/** The shared track, from red's start square clockwise. */
export const LOOP: Cell[] = (() => {
  const red: Cell[] = [];
  for (let x = 0; x <= 5; x++) red.push({ x, y: 6 });
  for (let y = 5; y >= 0; y--) red.push({ x: 6, y });
  red.push({ x: 7, y: 0 });
  const loop: Cell[] = [];
  for (let q = 0; q < 4; q++) for (const c of red) loop.push(turnCell(c, q));
  return loop;
})();

/** Red's stable slots (the top-left yard), one per horse. */
const STABLE_SLOTS: Cell[] = [
  { x: 1.75, y: 1.75 },
  { x: 3.25, y: 1.75 },
  { x: 1.75, y: 3.25 },
  { x: 3.25, y: 3.25 },
];

/** The middle of a colour's yard. */
export const yardCentre = (color: number) => turnCell({ x: 2.5, y: 2.5 }, color);

/** The cell (or stable slot) of a horse of `color` at `position`. */
export function cellOf(color: number, position: number, horse: number): Cell {
  if (position === STABLE) return turnCell(STABLE_SLOTS[horse] as Cell, color);
  if (position > GATE) return turnCell({ x: position - GATE, y: 7 }, color);
  return LOOP[(color * 13 + position) % TRACK] as Cell;
}

/** The home column of `color`, squares 1–6. */
export const homeCells = (color: number) =>
  Array.from({ length: HOME }, (_, i) => turnCell({ x: i + 1, y: 7 }, color));

/** A colour's start square on the track. */
export const startCell = (color: number) => LOOP[color * 13] as Cell;
