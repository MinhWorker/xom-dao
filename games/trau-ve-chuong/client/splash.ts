/** `?splash`: a pile-up on the mud, which the Hub's art is made from (`scripts/splash.mjs`). */
import { herdOf } from '../server/game/herd.js';
import { readLevel } from '../server/game/levels.js';
import type { FieldView } from './scene.js';

const FIELD = '#...##/..v..#/....../.~~..o/#..h.. T2204,T3211,N4431,T1454 R';

export function stage(view: FieldView) {
  document.body.classList.add('splash');
  view.room = {
    left: innerWidth * 0.36,
    right: innerWidth * 1.04,
    top: -40,
    bottom: innerHeight + 60,
  };
  const level = readLevel(FIELD);
  view.load(level, 0, herdOf(level));
  view.stage([
    { beast: 0, mood: 'dizzy' },
    { beast: 1, mood: 'shock' },
    { beast: 2, mood: 'oops' },
    { beast: 3, mood: 'chew' },
  ]);
  for (let i = 0; i < 26; i++) view.draw(1 / 60);
  document.body.setAttribute('data-ready', '');
}
