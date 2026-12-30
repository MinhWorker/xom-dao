/** `?splash`: half of a reef swept clean, which the Hub's art is made from (`scripts/splash.mjs`). */
import { layoutOf } from '../server/game/bays.js';
import type { State } from '../server/game/model.js';
import { newRun, step } from '../server/game/rules.js';
import { goOut, newSea, seaStep, take } from '../server/game/sea.js';
import { chance } from './paint.js';
import type { SeaView } from './scene.js';

const BAY = 2;
const SPOT = { x: 21, y: -27 };

/** The boat goes left into the trash; all behind it is clean. */
function halfway(): State {
  const state = newRun(5);
  state.seas.push(newSea(1), newSea(BAY));
  state.reached = BAY;
  state.hull = 2;
  Object.assign(state.ups, { reach: 6, pull: 8, hold: 10 });
  state.phase = 'yard';
  step(state, [{ act: 'sail', bay: BAY }], () => {});
  goOut(state);
  state.cans = [];
  Object.assign(state.boat, SPOT);
  const { n, x, y } = layoutOf(BAY);
  for (let i = 0; i < n; i++) {
    const [dx, dy] = [(x[i] ?? 0) - SPOT.x, (y[i] ?? 0) - SPOT.y];
    if (dx > -2.5 + Math.abs(dy) * 0.12 + Math.sin(dy * 0.7) * 1.6) take(state, i);
  }
  state.hold = 900;
  const sea = state.seas[BAY];
  if (sea) Object.assign(sea, { back: 4, nets: 255, dirt: layoutOf(BAY).dirt * 0.71 });
  return state;
}

export function stage(view: SeaView) {
  Math.random = chance(12);
  document.body.classList.add('splash');
  // Small until all is in its place: a machine without a graphics card draws this too.
  view.resize(innerWidth / 8, innerHeight / 8);
  const state = halfway();
  view.reset(state);
  view.aside = { x: 2.4, y: 0.4, close: 1.35 };
  Object.assign(state.boat, { px: -8, py: 1 });
  for (let i = 0; i < 130; i++) {
    // It holds its place in the picture while it pulls the last pieces in.
    if (i > 108) seaStep(state, (event) => view.happen(event, state));
    Object.assign(state.boat, SPOT, { vx: -5, vy: 0.4 });
    view.draw(state, 1 / 30, 0);
  }
  view.resize(innerWidth, innerHeight);
  view.draw(state, 0.001, 0);
  document.body.setAttribute('data-ready', '');
}
