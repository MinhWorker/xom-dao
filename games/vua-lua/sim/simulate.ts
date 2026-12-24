/**
 * Plays runs with no server and prints when each level comes and what the farm is by then, to
 * tune `server/game/tuning.ts` and `content.ts`.
 *
 *   npm run simulate -w @xomdao/game-vua-lua -- [--runs 3] [--hours 4] [--taps 2] [--heirs 1]
 *
 * `--taps` is how often a second the player taps; `--heirs` how often it hands the farm on.
 */

import { PERK_IDS } from '../server/game/content.js';
import { type State, TICK_RATE } from '../server/game/model.js';
import { decide, hands } from '../server/game/player.js';
import { goldFor, newRun, step } from '../server/game/rules.js';
import { moveOf, standingOf } from '../server/game/tree.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const taps = arg('taps', 2);
const heirs = arg('heirs', 0);

for (let run = 1; run <= arg('runs', 2); run++) {
  const state: State = newRun(run * 7919);
  const orders = { done: 0, lost: 0 };
  let left = heirs;
  let level = 1;
  let born = 0;
  let slow = 0;
  const began = performance.now();
  const ticks = arg('hours', 3) * 3600 * TICK_RATE;
  for (let tick = 0; tick < ticks; tick++) {
    const inputs = tick % TICK_RATE === 0 ? decide(state) : [];
    if (tick % Math.round(TICK_RATE / taps) === 0) inputs.push(...hands(state, 1));
    if (left > 0 && state.level >= 12) {
      left--;
      console.log(`  — handed on at ${(tick / 600).toFixed(0)} min for ${goldFor(state)} gold`);
      inputs.push({ act: 'heir' });
      born = tick;
      level = 1;
    }
    for (const id of PERK_IDS) {
      if (standingOf(state, id) === 'ready') {
        inputs.push(moveOf(state, id));
        break;
      }
    }
    const t = performance.now();
    step(state, inputs, (e) => {
      if (e.kind === 'delivered') orders.done++;
      if (e.kind === 'lost') orders.lost++;
    });
    slow = Math.max(slow, performance.now() - t);
    if (state.level > level) {
      level = state.level;
      const works = Object.entries(state.works).map(([id, w]) => `${id}${w.level}`);
      console.log(
        `  lv ${String(level).padStart(2)} at ${((tick - born) / 600).toFixed(1).padStart(6)} min | cash ${Math.round(state.cash)} | +${(state.income * 60).toFixed(0)}/min | plots ${state.plots.length} crew ${state.crew} | orders ${orders.done}/${orders.done + orders.lost} | goal ${state.goal} | ${works.join(' ')}`,
      );
    }
  }
  const us = ((performance.now() - began) * 1000) / ticks;
  console.log(
    `run ${run}: level ${state.level}, fame ${state.allFame}, goal ${state.goal}, ${us.toFixed(1)} µs a tick with the player, slowest step ${slow.toFixed(1)} ms, state ${JSON.stringify(state).length} B`,
  );
}
