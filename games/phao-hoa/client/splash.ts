/** `?splash`: the height of Giao thừa, which the Hub's art is made from (`scripts/splash.mjs`). */
import { UPGRADE_IDS } from '../server/game/content.js';
import { newRun, step } from '../server/game/rules.js';
import type { Show } from './show.js';

export function stage(show: Show) {
  document.body.classList.add('splash');
  const state = newRun(4);
  state.place = 2;
  state.phase = 'shop';
  for (const id of UPGRADE_IDS) state.ups[id] = 3;
  step(state, [{ act: 'night', tall: false }], () => {});
  state.shells = state.shells.filter((s) => s.x > 1000 * 16 && !s.next).slice(0, 26);
  show.resize(state, { w: 1600, h: 660 });
  /** A full flower: rings of sparks, one within the other. */
  const flower = (x: number, y: number, k: number, far: number, fall: number, life = 40) => {
    for (let ring = 0; ring < 4; ring++) {
      const a = ring * 0.7 + k;
      show.spray({
        ...{ x, y, k, life, n: 26 - ring * 3, arc: 0, pop: 0 },
        ...{ dx: Math.cos(a) * 1024, dy: Math.sin(a) * 1024 },
        ...{ far: far * (1 - ring * 0.23), fall: fall * (1 - ring * 0.1) },
      });
    }
  };
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.02) show.draw({ ...state, shells: [] }, 0.02, 0);
  };
  flower(1385, 200, 1, 235, 210, 62);
  wait(0.55);
  flower(960, 400, 2, 135, 24);
  wait(0.12);
  flower(1130, 205, 0, 225, 30);
  wait(0.14);
  flower(1450, 430, 4, 140, 20);
  wait(0.1);
  flower(850, 160, 3, 120, 16);
  wait(0.2);
  flower(1270, 420, 1, 80, 10);
  show.happen({ kind: 'swept' });
  wait(0.16);
  document.body.setAttribute('data-ready', '');
}
