/** `?splash`: a staged moment of a dive, which the Hub's art is made from (`scripts/splash.mjs`). */
import { K } from '../server/game/content.js';
import { TOPS } from '../server/game/economy.js';
import { at } from '../server/game/ground.js';
import { newRun, step } from '../server/game/rules.js';
import { WIDTH } from '../server/game/tuning.js';
import type { GroundView } from './scene.js';

/** The ground around the floor of the crystal forest, a row a line. */
const GROUND = [
  '..pp...__.cc.',
  '.ppp.____.ccc',
  '.pB..____A.c.',
  'AA.._______B.',
  '.R.l_______.X',
  '..lll____AA..',
  'SSSSSS__SWSSS',
  'oo.R..__.A.LL',
  '.o.G..___.RLL',
  '..RR.B__..LLL',
  'LL..oo.o..b..',
];
const KINDS: Record<string, number> = {
  _: K.open,
  p: K.pink,
  c: K.cyan,
  l: K.lime,
  A: K.oreA,
  B: K.oreB,
  o: K.oreA,
  R: K.rock,
  X: K.chest,
  G: K.relic,
  L: K.lava,
  S: K.seam,
  W: K.weak,
  b: K.barrel,
};

export function stage(view: GroundView) {
  document.body.classList.add('splash');
  const state = newRun(12);
  Object.assign(state, { reached: 6, deepest: TOPS[6] ?? 0 });
  Object.assign(state.ups, { tool: 23, lamp: 10, mole: 2 });
  step(state, [{ act: 'dive', from: 5 }], () => {});
  const { dive } = state;
  if (!dive) return;
  const top = (TOPS[6] ?? 0) - 7;
  GROUND.forEach((line, i) => {
    for (let x = 0; x < WIDTH; x++)
      dive.cells[at(dive, x, top + i)] = KINDS[line[x] ?? '.'] ?? K.soil;
  });
  const stand = (
    who: { x: number; y: number; fx: number; fy: number; go: number },
    x: number,
    row: number,
  ) => Object.assign(who, { x, y: top + row, fx: x, fy: top + row, go: 1 });
  stand(dive.digger, 8, 4);
  dive.face = [1, 0];
  dive.cells[at(dive, 9, top + 4)] = K.oreB;
  dive.cells[at(dive, 10, top + 4)] = K.soil;
  const [first, second] = dive.moles;
  if (first) Object.assign(stand(first, 4, 3), { aim: at(dive, 3, top + 4) });
  if (second) Object.assign(stand(second, 7, 9), { aim: at(dive, 6, top + 10) });
  view.zoom = 1.42;
  view.resize(innerWidth, innerHeight);
  view.posed = { cx: 6.5, cy: top + 5.1, ax: innerWidth * 0.69, ay: innerHeight * 0.5 };
  view.reset(state);
  dive.lamp = 60 * 60;
  const [x, y] = [9, top + 4];
  view.happen({ kind: 'strike', x, y, what: K.oreB, crit: true }, state);
  view.happen({ kind: 'broke', x: 8, y: y - 1, what: K.oreB, cash: 0, by: 'hand' }, state);
  view.happen({ kind: 'broke', x, y, what: K.oreA, cash: 0, by: 'hand' }, state);
  for (let i = 0; i < 6; i++) view.draw(state, 0.016);
  document.body.setAttribute('data-ready', '');
}
