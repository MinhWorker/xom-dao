/**
 * Plays runs with no server and prints what is reached when, to tune `server/game/tuning.ts` and
 * `content.ts`.
 *
 *   npm run simulate -w @xomdao/game-banh-mi -- [--runs 1] [--hours 4] [--taps 2] [--find 60]
 *
 * `--taps` is how often a second the player taps, `--find` how many seconds it takes to work out a
 * recipe that can be made.
 */
import { FILL_IDS, PLACES } from '../server/game/content.js';
import { type State, TICK_RATE } from '../server/game/model.js';
import { decide, guess, hands, ripe, treat } from '../server/game/player.js';
import { marksFor, newRun, step } from '../server/game/rules.js';
import { SandwichGame } from '../server/game/SandwichGame.js';
import { size } from '../server/game/sandwich.js';
import { income } from '../server/game/shops.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const taps = arg('taps', 2);
const find = arg('find', 60);
const show = (x: number) => (x < 1e6 ? String(Math.round(x)) : x.toExponential(1));

for (let run = 1; run <= arg('runs', 1); run++) {
  const state: State = newRun(run * 7919);
  let seed = run;
  const roll = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let slow = 0;
  let born = 0;
  const ticks = arg('hours', 3) * 3600 * TICK_RATE;
  const say = (tick: number, what: string) =>
    console.log(
      `${(tick / 600).toFixed(1).padStart(6)} min (+${((tick - born) / 600).toFixed(1).padStart(5)}) ${what.padEnd(24)} cash ${show(state.cash).padStart(8)} +${show(income(state)).padStart(8)}/s fills ${size(state.fills)} book ${state.book.length} hearts ${state.counts.tim ?? 0} goal ${state.goal} marks ${marksFor(state)} | ${state.shops.map((s) => `${s.level}${'.'.repeat(s.crew)}${'='.repeat(s.line)}`).join(' ')}`,
    );
  for (let tick = 0; tick < ticks; tick++) {
    const inputs = tick % (TICK_RATE / 2) === 0 ? decide(state) : [];
    if (tick % Math.round(TICK_RATE / taps) === 0) inputs.push(hands(state));
    if (tick % (find * TICK_RATE) === find * TICK_RATE - 1) {
      const next = guess(state);
      if (next) inputs.push(next);
    }
    if (state.guest && state.guest.wait - state.guest.left > 15 && tick % 50 === 0) {
      const next = treat(state, roll);
      if (next) inputs.push(next);
    }
    if (tick % 600 === 0 && ripe(state) && tick - born > 12000) {
      say(tick, 'NHƯỢNG QUYỀN');
      inputs.push({ act: 'franchise' });
      born = tick;
    }
    const t = performance.now();
    step(state, inputs, (e) => {
      if (e.kind === 'opened') say(tick, PLACES[e.place]?.name ?? '');
      if (e.kind === 'hired' && e.place === 0 && !state.perks.tho) say(tick, `thợ ${e.crew}`);
      if (e.kind === 'bought' && e.what === 'fill' && born === 0)
        say(tick, FILL_IDS[size(state.fills) - 1] ?? '');
    });
    slow = Math.max(slow, performance.now() - t);
  }
  say(ticks, 'hết');
  console.log(
    `run ${run}: all ${show(state.all)}, score ${new SandwichGame().score(state)}, slowest step ${slow.toFixed(1)} ms, state ${JSON.stringify(state).length} B, perks ${JSON.stringify(state.perks)}`,
  );
}
