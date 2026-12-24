/** `?splash`: a feast on its way home, which the Hub's art is made from (`scripts/splash.mjs`). */
import { KINDS } from '../server/game/content.js';
import { BACK, HAUL, OUT, type State } from '../server/game/model.js';
import { walkOf } from '../server/game/path.js';
import { newRun } from '../server/game/rules.js';
import type { FloorView } from './scene.js';

const PATHS = [
  [84, 320, 330, 372, 520, 352, 700, 318, 880, 296, 1060, 250],
  [84, 320, 300, 430, 470, 466, 660, 470, 820, 442, 1060, 440],
  [84, 320, 250, 250, 420, 206, 520, 268, 660, 262, 740, 176, 1000, 130],
];

/** What is carried by which path, how far from the nest, by how many workers and soldiers. */
const LOADS = [
  { kind: 'ga', path: 0, s: 585, workers: 25, soldiers: 7 },
  { kind: 'banhchung', path: 0, s: 806, workers: 22, soldiers: 2 },
  { kind: 'xoai', path: 1, s: 720, workers: 21, soldiers: 3 },
  { kind: 'cachua', path: 2, s: 785, workers: 13, soldiers: 0 },
] as const;

function parade(): State {
  const state = newRun(5);
  state.trails = PATHS.map((pts, i) => ({
    ...{ id: i + 1, pts, scout: false, focus: false, idle: 0, gone: false },
  }));
  state.workers = [];
  state.soldiers = [];
  state.rooms = { tho: 20, linh: 8 };
  state.morsels = LOADS.map(({ kind, path, s }, i) => ({
    ...{ id: i + 1, kind, left: 0, of: 0, weight: 1, crew: 1, t: path + 1, s, trophy: 0 },
    ...(({ x, y }) => ({ x, y }))(walkOf(PATHS[path] ?? []).at(s)),
  }));
  const rice = KINDS.indexOf('com');
  for (const [i, { path, s, workers, soldiers }] of LOADS.entries()) {
    const squad = { t: path + 1, s, m: HAUL, c: -1, v: 0, f: i + 1, w: 0 } as const;
    for (let k = 0; k < workers; k++) state.workers.push({ ...squad });
    for (let k = 0; k < soldiers; k++) state.soldiers.push({ ...squad });
  }
  for (let k = 0; k < 46; k++) {
    const home = k % 3 > 0;
    state.workers.push({
      ...{ t: (k % 3) + 1, s: 190 + ((k * 137) % 760), m: home ? BACK : OUT },
      ...{ c: home ? rice : -1, v: 1, f: 0, w: 0 },
    });
  }
  return state;
}

export function stage(view: FloorView) {
  document.body.classList.add('splash');
  view.resize(innerWidth, innerHeight);
  const scale = innerWidth / 760;
  // The feast is in the right part, under nothing that the Hub writes over it.
  Object.assign(view.layout, {
    scale,
    cx: innerWidth * 0.64 - (650 - 600) * scale,
    cy: innerHeight / 2 - (330 - 320) * scale,
  });
  const state = parade();
  // The ones on their own walk, so that they face where they go.
  for (let i = 0; i < 40; i++) {
    for (const squad of state.workers)
      if (squad.m !== HAUL) squad.s += squad.m === BACK ? -4 : 4;
    view.draw(state, i, 1, 0.1);
  }
  document.body.setAttribute('data-ready', '');
}
