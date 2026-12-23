/** `?splash`: a staged moment of a run, which the Hub's art is made from (`scripts/splash.mjs`). */
import { CROP_IDS } from '../server/game/content.js';
import { newPlot } from '../server/game/farm.js';
import { newRun } from '../server/game/rules.js';
import { mainOf, recipesOf } from '../server/game/works.js';
import type { FarmView } from './scene.js';

export async function stage(view: FarmView) {
  document.body.classList.add('splash');
  view.resize(innerWidth, innerHeight);
  const state = newRun(5);
  Object.assign(state, { level: 14, day: 1, fame: 0 });
  state.plots = Array.from({ length: 16 }, (_, i) => {
    const plot = newPlot();
    const age = [1, 0.8, 0.5, 1, 0.9, 1, 0.3, 0.6, 1, 0.45, 1, 0.75, 0.2, 1, 0.6, 1][i] ?? 1;
    const crop = CROP_IDS[[0, 5, 2, 0, 3, 2, 0, 1, 5, 0, 3, 2, 0, 0, 4, 2][i] ?? 0] ?? 'te';
    return {
      ...plot,
      crop,
      grown: age,
      water: 90,
      stage: age === 1 ? ('ripe' as const) : ('grow' as const),
    };
  });
  state.hands = [3, 5, 8, 13].map((plot) => ({ plot, walk: 0 }));
  for (const [id, level] of [
    ['san-phoi', 5],
    ['nha-xay', 9],
    ['bep', 5],
    ['chuong-vit', 4],
    ['nha-nam', 2],
    ['coi-bot', 5],
    ['lo-banh', 9],
    ['lo-ruou', 5],
  ] as const) {
    const recipe = recipesOf(state, id)[0];
    if (recipe && mainOf(recipe))
      state.works[id] = {
        level,
        crew: 2,
        recipe,
        on: true,
        stop: 0,
        done: 2,
        size: 1,
        batch: recipe,
      };
  }
  view.bare = true;
  const scale = innerWidth / 1190;
  view.aim({ scale, x: 38, y: 142 - innerHeight / scale / 2 });
  for (let i = 0; i < 36; i++) view.draw(state, 0.1);
  document.body.setAttribute('data-ready', '');
}
