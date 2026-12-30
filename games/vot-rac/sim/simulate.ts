/**
 * Plays runs with no server and prints when each boat is built and each bay opens, to tune
 * `server/game/content.ts` and `tuning.ts`.
 *
 *   npm run simulate -w @xomdao/game-vot-rac -- [--runs 1] [--hours 4] [--every 0.4] [--shop 1.5] [--trips 1]
 *
 * `--every` is how many seconds pass between two turns of the wheel, `--shop` between two purchases; `--trips` prints each trip.
 */
import { HULLS, UPGRADE_IDS } from '../server/game/content.js';
import { cleanOf, holdOf, income } from '../server/game/economy.js';
import { TICK_RATE } from '../server/game/model.js';
import { shop, steer } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';
import { TRIP } from '../server/game/tuning.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const every = Math.round(arg('every', 0.4) * TICK_RATE);
const pause = Math.round(arg('shop', 1.5) * TICK_RATE);

for (let run = 1; run <= arg('runs', 1); run++) {
  const state = newRun(run * 7919);
  const began = performance.now();
  const ticks = arg('hours', 4) * 3600 * TICK_RATE;
  let slow = 0;
  let size = 0;
  let trips = 0;
  let taken = [0, 0];
  let sold = 0;
  let at = 0;
  const ends = { time: 0, fuel: 0, back: 0 };
  const say = (tick: number, what: string) =>
    console.log(
      `${(tick / 60 / TICK_RATE).toFixed(1).padStart(6)} min  ${what.padEnd(26)} | bay ${state.bay + 1} ${(cleanOf(state, state.bay) * 100).toFixed(0)}% | cash ${Math.round(state.cash)} +${income(state).toFixed(0)}/s | hold ${holdOf(state)} | trips ${trips} | took ${taken.join('+')} | ${UPGRADE_IDS.map((id) => `${id}${state.ups[id]}`).join(' ')}`,
    );
  for (let tick = 0; tick < ticks; tick++) {
    const inputs = tick % every === 0 ? steer(state) : [];
    if (tick % pause === 0) {
      const bought = shop(state);
      if (bought) inputs.push(bought);
    }
    const t = performance.now();
    step(state, inputs, (e) => {
      if (e.kind === 'home') {
        trips++;
        ends[e.why]++;
        const { no, kg, cash, cans } = state.trip;
        const seconds = TRIP.seconds - state.left / TICK_RATE;
        if (arg('trips', 0))
          say(
            tick,
            `trip ${no} ${e.why} ${seconds.toFixed(0)}s ${kg}kg +${cash.toFixed(0)} ${cans} cans`,
          );
      }
      if (e.kind === 'take')
        taken =
          e.by < 0 ? [(taken[0] ?? 0) + 1, taken[1] ?? 0] : [taken[0] ?? 0, (taken[1] ?? 0) + 1];
      if (e.kind === 'sell') sold += e.cash;
      if (e.kind === 'launched') say(tick, HULLS[e.hull]?.name ?? '');
      if (e.kind === 'open') say(tick, `opens bay ${e.bay + 1}`);
      if (e.kind === 'sailed') {
        say(tick, `sails to bay ${e.bay + 1} (${((tick - at) / 60 / TICK_RATE).toFixed(1)} min)`);
        at = tick;
        taken = [0, 0];
        trips = 0;
      }
      if (e.kind === 'clear') say(tick, `CLEAR, bonus ${Math.round(e.cash)}`);
    });
    slow = Math.max(slow, performance.now() - t);
    if (tick % 900 === 0) size = Math.max(size, JSON.stringify(state).length);
  }
  console.log(
    `run ${run}: ${state.trip.no} trips (time ${ends.time}, fuel ${ends.fuel}, back ${ends.back}), ${Math.floor(state.kg)} kg, sold ${Math.round(sold)}, ${(((performance.now() - began) * 1000) / ticks).toFixed(0)} µs a tick, slowest ${slow.toFixed(1)} ms, state up to ${size} B`,
  );
}
