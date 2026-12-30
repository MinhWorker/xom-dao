/** `?splash`: a castle in the middle of its fall, which the Hub's art is made from (`scripts/splash.mjs`). */
import { readLevel } from '../server/game/levels.js';
import type { Event } from '../server/game/model.js';
import { begin, newRun, stageLevel, step } from '../server/game/rules.js';
import type { View } from './view.js';

const CASTLE =
  'oj/./tp4.9 tp6.9 M5.9 tb5.9 tp5.2 tp6.6 m5.9 tb5.9 tr5.9 sp8.2 sp10 Q9.1 sb9.1 sp8.4 sp9.8 H9.1 sb9.1 g9.1';

export function stage(view: View) {
  document.body.classList.add('splash');
  const level = readLevel(CASTLE);
  stageLevel(level);
  const state = newRun();
  begin(state, -1, level);
  view.load(level, 0, state, false);
  view.resize(innerWidth, innerHeight);
  view.frame({ left: -12.2, right: 10.9, low: -1.2, high: 7.6 });
  // A cry would hide the roof coming down.
  view.fx.word = () => {};
  const happen = (event: Event) => view.happen(event, state);
  step(state, [{ act: 'shoot', x: -127, y: -14 }], happen);
  for (let i = 1; i < 41; i++) {
    step(state, i === 5 ? [{ act: 'trick' }] : [], happen);
    view.draw(state, 1 / 60, 0);
  }
  document.body.setAttribute('data-ready', '');
}
