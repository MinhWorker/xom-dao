/** `?splash`: a staged moment of a run, which the Hub's art is made from (`scripts/splash.mjs`). */
import { type Event, WIDTH } from '../server/game/model.js';
import { choose } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';
import { layoutOf } from './layout.js';
import type { EggView } from './scene.js';

export function stage(view: EggView) {
  document.body.classList.add('splash');
  const layout = layoutOf(innerWidth, innerHeight);
  const left = innerWidth * 0.68 - (WIDTH * layout.unit) / 2;
  view.resize(innerWidth, innerHeight, { ...layout, left });
  const state = newRun(4);
  Object.assign(state, { level: 9, y: 0.42 });
  const events: Event[] = [];
  // New rows of a later level bring in every kind.
  for (let i = 0; i < 60 * 48; i++) {
    const input = i % 70 === 0 ? choose(state, 300) : null;
    step(state, input ? [input] : [], (e) => events.push(e));
    if (state.rows.length > 8 && events.at(-1)?.kind === 'pop' && i > 1500) break;
  }
  const last = events.at(-1);
  const drawn = { state, alpha: 0, aim: 1900, guide: 99 };
  view.draw({ ...drawn, dt: 0.016 });
  if (last) view.happen(last, state);
  for (let i = 0; i < 9; i++) view.draw({ ...drawn, dt: 0.02 });
  document.body.setAttribute('data-ready', '');
}
