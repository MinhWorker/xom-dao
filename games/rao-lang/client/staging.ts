/** Where a fence first shows when the player takes one, and the Hub's art. */
import { EDGES, SLOTS, type State } from '../server/game/model.js';
import { fenceFault, placeOf, slotAt, stepsLeft } from '../server/game/rules.js';
import type { Marks } from './scene.js';

/** In front of the nearest rival: of the fences that can stand, one that touches their plot, or
 * else the nearest to it. */
export function firstGhost(state: State): number {
  const left = stepsLeft(state);
  let rival = -1;
  for (const [i, r] of state.runners.entries())
    if (i !== state.turn && !r.left && (rival < 0 || (left[i] as number) < (left[rival] as number)))
      rival = i;
  const { cell, edge } = state.runners[rival] ?? { cell: 40, edge: 0 };
  const lying = edge % 2 === 0;
  // The middle of the side of the plot that looks home.
  const y = Math.floor(cell / 9) + (edge === 0 ? 0 : edge === 2 ? 1 : 0.5);
  const x = (cell % 9) + (edge === 3 ? 0 : edge === 1 ? 1 : 0.5);
  let best = 0;
  let near = Infinity;
  for (let slot = 0; slot < SLOTS; slot++) {
    const at = placeOf(slot);
    const far = Math.hypot(at.row + 1 - y, at.col + 1 - x) + (at.upright === lying ? 3 : 0);
    if (far >= near || fenceFault(state, state.turn, slot)) continue;
    near = far;
    best = slot;
  }
  return best;
}

/** `?splash`: a close Match of four. */
export function staged(): { state: State; marks: Marks } {
  const at = (row: number, col: number) => row * 9 + col;
  const cells = [at(5, 4), at(3, 3), at(3, 5), at(5, 6)];
  const fences: [number, number, boolean, number][] = [
    [4, 3, false, 1],
    [2, 2, true, 0],
    [3, 5, false, 3],
    [4, 5, true, 2],
    [6, 2, false, 2],
    [6, 5, false, 0],
    [1, 4, false, 1],
    [5, 1, true, 3],
    [1, 6, true, 0],
  ];
  return {
    state: {
      runners: cells.map((cell, i) => ({
        id: `p${i}`,
        edge: (EDGES[4] as (typeof EDGES)[number])[i] as 0,
        cell,
        fences: 3,
        left: false,
      })),
      turn: 0,
      fences: fences.map(([row, col, upright, by]) => ({ slot: slotAt(row, col, upright), by })),
      last: null,
      plies: 9,
      phase: 'play',
      winner: null,
      ending: null,
      wins: {},
    },
    marks: { steps: [at(5, 3), at(5, 5), at(6, 4)], over: null, ghost: null, turn: 0 },
  };
}
