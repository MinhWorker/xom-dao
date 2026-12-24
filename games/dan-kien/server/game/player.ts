/** A computer player: it tunes the numbers (`sim/simulate.ts`) and plays `?demo&auto`. */
import { choose } from './colony.js';
import { NEST, PERK_IDS, ROOM_IDS, ROOMS } from './content.js';
import type { Input, State } from './model.js';
import { costOf, jellyFor, level, might, perk, perkCost, trailsOf } from './nest.js';
import { route } from './path.js';

const strokeTo = (state: State, x: number, y: number): Input => ({
  act: 'trail',
  pts: route(state.zone, NEST.x, NEST.y, x, y).map(Math.round),
});

/** What a fair player would do now; asked about once a second. */
export function decide(state: State, moves = false): Input[] {
  const inputs: Input[] = [];
  if (state.stomp && !state.stomp.alarm)
    inputs.push({ act: 'alarm', x: state.stomp.x, y: state.stomp.y });
  const live = state.trails.filter(({ gone, scout }) => !gone && !scout);
  if (state.honey && !live.some(({ pts }) => pts.at(-2) === state.honey?.x))
    inputs.push(strokeTo(state, state.honey.x, state.honey.y));
  else if (live.filter(({ idle }) => idle === 0).length < trailsOf(state)) {
    const all = might(state);
    const trophy = state.morsels.find((m) => m.trophy >= 0 && !m.t && m.weight < all * 0.8);
    const near = trophy && live.some(({ pts }) => pts.at(-2) === trophy.x);
    const goal = trophy && !near ? trophy : choose(state, all * 0.75);
    if (goal) inputs.push(strokeTo(state, goal.x, goal.y));
  }
  const hauling = state.morsels.find((m) => m.trophy >= 0 && m.crew > 0);
  if (hauling) {
    inputs.push({ act: 'rally' });
    const trail = live.find(({ pts, focus }) => !focus && pts.at(-2) === hauling.x);
    if (trail) inputs.push({ act: 'focus', trail: trail.id });
  }
  if (state.open - 1 > state.zone) inputs.push({ act: 'go', zone: state.open - 1 });
  // The cheapest room, with a liking for ants and jaws.
  const wish = (id: (typeof ROOM_IDS)[number]) =>
    costOf(state, id) * ({ tho: 1, ham: 1.1, chan: 1.8, cua: 3, linh: 1.5 }[id as 'tho'] ?? 2);
  const open = ROOM_IDS.filter(
    (id) => state.open > ROOMS[id].zone && level(state, id) < ROOMS[id].max,
  );
  const best = open.sort((a, b) => wish(a) - wish(b))[0];
  if (best && state.food >= costOf(state, best)) inputs.push({ act: 'dig', room: best });
  const gift = PERK_IDS.find(
    (id) => perk(state, id) <= Math.min(...PERK_IDS.map((p) => perk(state, p) + 1)),
  );
  if (gift && state.jelly >= perkCost(state, gift)) inputs.push({ act: 'perk', perk: gift });
  if (moves && jellyFor(state) && (state.won[5] ?? 0) & 128) inputs.push({ act: 'move' });
  return inputs;
}
