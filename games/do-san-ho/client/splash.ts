/** `?splash`: a staged reef, which the Hub's art is made from (`scripts/splash.mjs`). */
import { MARKED } from '../server/game/model.js';
import { levelAt, newRun } from '../server/game/rules.js';
import type { ReefView } from './scene.js';

/** The level on show, most of it open. */
const LEVEL = 39;
const ZONE = 3;

export function stage(view: ReefView) {
  document.body.classList.add('splash');
  view.room = {
    tall: false,
    left: innerWidth * 0.42,
    right: innerWidth * 1.0,
    top: -60,
    bottom: innerHeight + 40,
  };
  const level = levelAt(LEVEL);
  const cells = level.cells.map(({ kind, x }, i) =>
    kind === null ? (i % 3 ? MARKED : 0) : x > 13 && i % 2 ? 0 : 1,
  );
  view.show({ ...newRun(), level: LEVEL, cells }, ZONE);
  view.resize(innerWidth, innerHeight);
  view.draw(1);
  document.body.setAttribute('data-ready', '');
}
