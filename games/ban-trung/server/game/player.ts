import { type Input, MAX_AIM, type State } from './model.js';
import { canFire, foresee, group, yOf } from './rules.js';

/** A computer player for the demo and the simulator: aims at the biggest group it can reach. */
export function choose(state: State, step = 150): Input | null {
  if (!canFire(state)) return null;
  let best = { value: Number.NEGATIVE_INFINITY, aim: 0, swap: false };
  for (let aim = -MAX_AIM; aim <= MAX_AIM; aim += step) {
    const { spot } = foresee(state, aim);
    for (const swap of [false, true]) {
      const value = worth(state, spot, swap ? state.next : state.loaded) - (swap ? 0.5 : 0);
      if (value > best.value) best = { value, aim, swap };
    }
  }
  return best.swap ? { act: 'swap' } : { act: 'fire', aim: best.aim };
}

function worth(state: State, spot: { row: number; col: number }, kind: number): number {
  const rows = state.rows.map((cells) => [...cells]);
  const at = state.top - spot.row;
  while (rows.length <= at) rows.push(Array.from({ length: 13 }, () => -1));
  const cells = rows[at];
  if (cells) cells[spot.col] = kind;
  const size = group({ ...state, rows }, spot).length;
  const low = yOf(state, spot.row);
  return size >= 3 ? 10 * size + low : size * 3 - low;
}
