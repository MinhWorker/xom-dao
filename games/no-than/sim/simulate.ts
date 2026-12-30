/**
 * Plays runs with no server and prints when a computer player gets where, to tune `server/game/content.ts` and
 * `tuning.ts`.
 *
 *   npm run simulate -w @xomdao/game-no-than -- [--runs 1] [--hours 3] [--every 0.25] [--day 12] [--buy 1.5] [--nights]
 *
 * `--every` is how many seconds pass between two looks at where to aim, `--day` how long a day takes at least and
 * `--buy` each purchase in it (s); `--nights` prints every night.
 */
import { FOES } from '../server/game/content.js';
import { type State, TICK_RATE } from '../server/game/model.js';
import { aimAt, plan, tired } from '../server/game/player.js';
import { cityHp, clawsFor, placeOf } from '../server/game/power.js';
import { newRun, step } from '../server/game/rules.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const every = Math.max(1, Math.round(arg('every', 0.25) * TICK_RATE));

const look = (state: State) =>
  Object.entries(state.ups)
    .filter(([, n]) => n)
    .map(([id, n]) => `${id}${n}`)
    .join(' ');

for (let run = 1; run <= arg('runs', 1); run++) {
  const state = newRun(run * 7919);
  const began = performance.now();
  let seconds = 0;
  let ticks = 0;
  let falls = 0;
  let size = 0;
  let slow = 0;
  let lowest = 1;
  let started = 0;
  const say = (what: string) =>
    console.log(
      `${(seconds / 60).toFixed(1).padStart(6)} min  life ${state.lives + 1}  ${what.padEnd(34)} cash ${Math.round(state.cash)} | ${state.arm} | ${state.towers.map((t) => t.kind + t.lv).join(' ')} | lands ${state.lands.length} | ${look(state)}`,
    );
  while (seconds < arg('hours', 3) * 3600) {
    if (state.phase === 'day') {
      if (tired(state, falls)) {
        say(`REBORN, held ${state.held}, +${clawsFor(state.held)} claws`);
        step(state, [{ act: 'rebirth' }], () => {});
        falls = 0;
        continue;
      }
      const next = plan(state);
      seconds += next.act === 'night' ? arg('day', 8) : arg('buy', 1.2);
      started = seconds;
      lowest = 1;
      step(state, [next], () => {});
      continue;
    }
    const { night } = state;
    const t = performance.now();
    step(state, state.clock % every === 0 ? aimAt(state) : [], (e) => {
      if (e.kind === 'dawn') {
        if (process.argv.includes('--nights') || night % 5 === 0)
          say(
            `held ${night} (${placeOf(night).name}) in ${(seconds - started).toFixed(0)}s hp ${(lowest * 100).toFixed(0)}% after ${falls} falls`,
          );
        falls = 0;
      }
      if (e.kind === 'fallen') {
        falls++;
        if (process.argv.includes('--nights'))
          say(
            `FELL ${night} at ${(e.share * 100).toFixed(0)}% (${state.foes.map((f) => FOES[f.k]?.id).join(',')})`,
          );
      }
    });
    slow = Math.max(slow, performance.now() - t);
    lowest = Math.min(lowest, state.hp / cityHp(state));
    seconds += 1 / TICK_RATE;
    ticks++;
    if (ticks % 200 === 0) size = Math.max(size, JSON.stringify(state).length);
  }
  console.log(
    `run ${run}: best ${state.best}, ${(((performance.now() - began) * 1000) / ticks).toFixed(0)} µs a tick, slowest ${slow.toFixed(1)} ms, state up to ${size} B`,
  );
}
