/** `?splash`: a staged moment, which the Hub's art is made from (`scripts/splash.mjs`). */

import { newRun } from '../server/game/rules.js';
import { maskOf } from '../server/game/sandwich.js';
import type { StreetView } from './scene.js';

export async function stage(view: StreetView) {
  document.body.classList.add('splash');
  const state = newRun(11);
  const menu = maskOf(['bo', 'pate', 'cha-lua', 'do-chua', 'ngo']);
  state.shops = [{ level: 40, crew: 3, line: 0, done: 0.45, menu }];
  state.guest = { id: 1, who: 'chu-ba', wishes: [], line: 0, left: 100, wait: 120 };
  state.van = 3.6;
  view.resize(innerWidth, innerHeight);
  view.fit({
    left: innerWidth * 0.36,
    right: innerWidth * 1.0,
    top: 0,
    bottom: innerHeight * 0.93,
  });
  for (let i = 0; i < 130; i++) view.draw(state, 0.05);
  document.body.setAttribute('data-ready', '');
}
