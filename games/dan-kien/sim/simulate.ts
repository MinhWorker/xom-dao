/**
 * Plays runs with no server and prints when each place opens and what the nest is by then, to tune
 * `server/game/tuning.ts` and `content.ts`.
 *
 *   npm run simulate -w @xomdao/game-dan-kien -- [--runs 1] [--hours 3] [--every 1.5] [--idle]
 *
 * `--every` is how many seconds pass between two looks of the player; `--idle` only buys rooms.
 */
import { ROOM_IDS, WHOLES } from '../server/game/content.js';
import { TICK_RATE } from '../server/game/model.js';
import { might, soldiersOf, workersOf } from '../server/game/nest.js';
import { decide } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const idle = process.argv.includes('--idle');
const every = Math.round(arg('every', 1.5) * TICK_RATE);

for (let run = 1; run <= arg('runs', 1); run++) {
  const state = newRun(run * 7919);
  const ticks = arg('hours', 2) * 3600 * TICK_RATE;
  const began = performance.now();
  let slow = 0;
  let size = 0;
  let buys = 0;
  let last = 0;
  const say = (tick: number, what: string) =>
    console.log(
      `${(tick / 600).toFixed(1).padStart(6)} min  ${what.padEnd(22)} | ${workersOf(state)}+${soldiersOf(state)} ants, might ${Math.round(might(state))} | +${state.income.toFixed(1)}/s | ${ROOM_IDS.map((id) => `${id}${state.rooms[id] ?? 0}`).join(' ')} | buys ${buys} | book ${Object.keys(state.book).length}/${WHOLES.length}`,
    );
  for (let tick = 0; tick < ticks; tick++) {
    let inputs = tick % every === 0 ? decide(state, true) : [];
    if (idle) inputs = inputs.filter(({ act }) => act !== 'trail' && act !== 'alarm');
    const t = performance.now();
    step(state, inputs, (e) => {
      if (e.kind === 'dug') buys++;
      if (e.kind === 'open') say(tick, `opens place ${e.zone + 1}`);
      if (e.kind === 'feast') say(tick, 'FEAST');
      if (e.kind === 'moved') say(tick, `house ${state.house}, jelly +${e.jelly}`);
    });
    slow = Math.max(slow, performance.now() - t);
    if (tick % 600 === 0) size = Math.max(size, JSON.stringify(state).length);
    if (tick - last >= 6000) {
      last = tick;
      say(tick, `  (house ${state.house}, place ${state.zone + 1})`);
    }
  }
  console.log(
    `run ${run}: points ${state.points}, ${(((performance.now() - began) * 1000) / ticks).toFixed(0)} µs a tick, slowest ${slow.toFixed(1)} ms, state up to ${size} B`,
  );
}
