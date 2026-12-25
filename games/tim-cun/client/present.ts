/** What a tap means, and where the puppies that follow walk: pure. */
import type { Input } from '../server/game/model.js';
import {
  beside,
  DIRS,
  type Dir,
  type Field,
  move,
  walkTo,
  type Yard,
  yardOf,
} from '../server/game/yard.js';

/** The cells the kid has left, the last one first: puppies walk in them. */
export function trailOf(field: Field, moves: string, most = 4): number[] {
  let yard = yardOf(field);
  const trail: number[] = [];
  for (const dir of moves.toUpperCase()) {
    trail.unshift(yard.kid);
    yard = move(field, yard, dir as Dir).yard;
  }
  return trail.slice(0, most);
}

/**
 * A tap on a cell: beside the kid it is a step (a push, if a box is there), further off a walk; a box out of
 * reach is walked up to. `null` when there is no way.
 */
export function tapOn(field: Field, yard: Yard, cell: number): Input | null {
  if (cell === yard.kid) return null;
  const dir = DIRS.find((d) => beside(field, yard.kid, d) === cell);
  if (dir) return { act: 'step', dir };
  if (!yard.boxes.includes(cell))
    return walkTo(field, yard, cell) ? { act: 'walk', to: cell } : null;
  let best: { to: number; long: number } | null = null;
  for (const d of DIRS) {
    const to = beside(field, cell, d);
    const way = to < 0 ? null : walkTo(field, yard, to);
    if (way?.length && (!best || way.length < best.long)) best = { to, long: way.length };
  }
  return best && { act: 'walk', to: best.to };
}
