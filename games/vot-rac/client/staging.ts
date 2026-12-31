/** `?demo` with a scene set up: `&bay=2&hull=3&clean=0.6&cash=500&levels=4&fuel=0.5&left=30&yard`. */
import { layoutOf } from '../server/game/bays.js';
import { UPGRADE_IDS } from '../server/game/content.js';
import { cleanOf, seaOf, tankOf, topOf } from '../server/game/economy.js';
import { type State, TICK_RATE } from '../server/game/model.js';
import { step } from '../server/game/rules.js';
import { goHome, goOut, isGone, newSea, seaStep, take } from '../server/game/sea.js';

export function prepare(state: State, params: URLSearchParams) {
  const number = (name: string) => Number(params.get(name) ?? 0);
  const still = () => {};
  const bay = number('bay');
  state.hull = number('hull');
  state.phase = 'yard';
  for (const id of UPGRADE_IDS)
    if (id !== 'fleet') state.ups[id] = Math.min(topOf(state, id), number('levels'));
  if (bay > 0) {
    while (state.seas.length <= bay) state.seas.push(newSea(state.seas.length));
    for (const sea of state.seas.slice(0, bay))
      Object.assign(sea, { done: true, back: 4, dirt: 0, left: 0, gone: [] });
    state.reached = bay;
    state.bay = -1;
    state.bay = 0;
    step(state, [{ act: 'sail', bay }], still);
  }
  for (let i = 0; i < number('fleet'); i++) {
    state.cash = 1e15;
    step(state, [{ act: 'buy', id: 'fleet' }], still);
  }
  const clean = number('clean');
  if (clean > 0) {
    const layout = layoutOf(state.bay);
    // From the raft outwards, with a ragged edge, the way it is cleaned in play.
    const order = Array.from({ length: layout.n }, (_, i) => i).sort((a, b) => far(a) - far(b));
    function far(i: number) {
      const [x, y] = [layout.x[i] ?? 0, layout.y[i] ?? 0];
      return (
        Math.hypot(x - layout.raft.x, y - layout.raft.y) *
        (1 + Math.sin(Math.atan2(y, x) * 5) * 0.2)
      );
    }
    for (const i of order) {
      if (cleanOf(state, state.bay) >= clean) break;
      if (!isGone(seaOf(state), i)) take(state, i);
    }
    seaStep(state, still);
  }
  state.trip.no = 0;
  goOut(state);
  if (params.has('fuel')) state.fuel = tankOf(state) * number('fuel');
  if (params.has('left')) state.left = number('left') * TICK_RATE;
  if (params.has('yard')) goHome(state, 'time', still);
  state.cash = number('cash');
  state.hold = 0;
}
