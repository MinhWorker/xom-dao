/** `?splash`: the bow against the hordes of a boss's night, which the Hub's art is made from (`scripts/splash.mjs`). */
import type { State } from '../server/game/model.js';
import { newRun, step } from '../server/game/rules.js';
import { hash } from './model.js';
import type { FieldView } from './scene.js';
import { playOn, prepare } from './staging.js';

/** Who stands where as the storm of bolts breaks out. */
const HORDE: readonly [kind: number, x: number, y: number][] = [
  ...([[10, 13.2, 4.6]] as [number, number, number][]),
  ...([0, 1, 2, 3, 4, 5, 6].map((i) => [0, 9.6 + (i % 3) * 1.3, 2.6 + i * 1.05]) as [
    number,
    number,
    number,
  ][]),
  ...([0, 1, 2, 3, 4].map((i) => [2, 8.4 + i * 1.7, 1.5 + (i % 3) * 3.4]) as [
    number,
    number,
    number,
  ][]),
  ...([0, 1, 2, 3].map((i) => [9, 12 + i * 1.2, 7.4 + (i % 2) * 1.5]) as [
    number,
    number,
    number,
  ][]),
  ...([
    [3, 11.6, 9.8],
    [3, 13.4, 1.4],
    [6, 10.6, 0.9],
    [8, 17.5, 8.6],
    [8, 18, 2.4],
  ] as [number, number, number][]),
];

function besieged(): State {
  const state = newRun(5);
  prepare(state, new URLSearchParams('night=10&spend=9000'));
  Object.assign(state.ups, { than: 1, chum: 4 });
  state.towers = state.towers.filter((tower) => tower.at % 26 < 8);
  state.lands = [];
  step(state, [{ act: 'night' }], () => {});
  playOn(state, 1);
  state.come = 99;
  state.foes = HORDE.map(([k, x, y], i) => ({
    ...{
      id: 900 + i,
      k,
      x,
      y,
      hp: 1e9,
      o: 0,
      slow: 0,
      stun: 0,
      burn: 0,
      hot: 0,
      cd: 0,
      t: 999,
      dash: 0,
    },
  }));
  Object.assign(state, { storm: 60, charge: 0, aim: { x: 15, y: 5.4 }, arm: 'no', bolts: [] });
  for (let i = 0; i < 40; i++) {
    const turn = (hash(i, 1) - 0.5) * 1.05;
    const far = 2.5 + hash(i, 2) * 9.5;
    const [dx, dy] = [Math.cos(turn) * 0.62, Math.sin(turn) * 0.62];
    state.bolts.push({
      ...{
        x: 1.5 + dx * far,
        y: 6 + dy * far,
        dx,
        dy,
        dmg: 0,
        left: 0,
        hit: [],
        gold: hash(i, 3) < 0.75,
      },
    });
  }
  return state;
}

export function stage(view: FieldView) {
  let seed = 7;
  Math.random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  document.body.classList.add('splash');
  const state = besieged();
  view.gloom = 0.93;
  view.pose = { at: [-3.4, 6.1, 14.2], to: [6.1, 2.2, 4.2], fov: 35 };
  view.resize(innerWidth, innerHeight);
  view.reset(state);
  // The moon behind the woods.
  for (const [size, alpha, color] of [
    [13, 0.5, '#ffe2a8'],
    [4.6, 1, '#fff4d6'],
  ] as const)
    view.fx.spawn({
      ...{ look: size > 9 ? 'soft' : 'hard', x: 31, y: 6.3, z: -36, from: size, to: size },
      ...{ color, alpha, add: size > 9 ? 1 : 0.4, long: 20 },
    });
  view.settle(state, 1.4);
  document.body.setAttribute('data-ready', '');
}
