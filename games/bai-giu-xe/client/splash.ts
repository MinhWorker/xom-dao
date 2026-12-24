/** `?splash`: a jam at the market, which the Hub's art is made from (`scripts/splash.mjs`). */
import { drive, parkedAt } from '../server/game/lot.js';
import { levelAt } from '../server/game/rules.js';
import type { LotView } from './scene.js';

/** The level on show, and how much of its way is done. */
const LEVEL = 59;
const DONE = 1;

export function stage(view: LotView) {
  document.body.classList.add('splash');
  view.room = {
    left: innerWidth * 0.31,
    right: innerWidth * 1.12,
    top: innerHeight * -0.04,
    bottom: innerHeight * 1.17,
  };
  const level = levelAt(LEVEL);
  let parked = parkedAt(level);
  for (const move of level.way.slice(0, DONE)) {
    const made = drive(level, parked, move);
    if (typeof made !== 'string') parked = made.now;
  }
  view.load(level, 0, parked);
  view.draw(1 / 60);
  document.body.setAttribute('data-ready', '');
}
