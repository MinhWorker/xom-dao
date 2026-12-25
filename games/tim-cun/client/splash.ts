/** `?splash`: a yard in the middle of it, which the Hub's art is made from (`scripts/splash.mjs`). */
import { readLevel } from '../server/game/levels.js';
import { yardOf } from '../server/game/yard.js';
import type { YardView } from './scene.js';

const YARD = '#....#/.pb.b./.kb.o./#..~~p 1';

export function stage(view: YardView) {
  document.body.classList.add('splash');
  view.room = {
    left: innerWidth * 0.4,
    right: innerWidth * 1.02,
    top: innerHeight * 0.06,
    bottom: innerHeight + 30,
  };
  const level = readLevel(YARD);
  view.load(level, 0, yardOf(level), []);
  view.resize(innerWidth, innerHeight);
  view.pose();
  for (let i = 0; i < 24; i++) view.draw(1 / 60);
  document.body.setAttribute('data-ready', '');
}
