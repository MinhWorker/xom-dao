/**
 * Plays runs with no server and prints each year of them, to tune `server/game/tuning.ts` and
 * `content.ts`.
 *
 *   npm run simulate -w @xomdao/game-phao-hoa -- [--runs 2] [--years 8] [--tries 8] [--nights]
 *
 * `--tries` is how many points the player weighs before a shot; `--nights` prints every night.
 */
import { PLACES } from '../server/game/content.js';
import { TICK_RATE } from '../server/game/model.js';
import { decide } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';
import { goalOf, shellCount } from '../server/game/tuning.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
/** Seconds a person takes to aim, and to buy one thing. */
const AIM = 2.5;
const BUY = 3;

for (let run = 1; run <= arg('runs', 2); run++) {
  const state = newRun(run * 7919);
  let seconds = 0;
  let slow = 0;
  let size = 0;
  let nights: string[] = [];
  let shells = shellCount(state);
  console.log(`run ${run}`);
  while (state.year <= arg('years', 8)) {
    const { year, place } = state;
    const inputs = decide(state, arg('tries', 8));
    if (inputs[0]?.act === 'buy') seconds += BUY;
    if (state.phase === 'ready' && inputs.length) seconds += AIM;
    const began = performance.now();
    let over = false;
    step(state, inputs, (e) => {
      if (e.kind === 'over') over = true;
      if (e.kind === 'night') shells = state.shells.length;
      if (e.kind === 'found' && process.argv.includes('--nights')) nights.push(`mix${e.mix}`);
    });
    slow = Math.max(slow, performance.now() - began);
    seconds += 1 / TICK_RATE;
    if (Math.floor(seconds * 30) % 20 === 0) size = Math.max(size, JSON.stringify(state).length);
    if (!over || !state.last) continue;
    const { booms, cash, chain, met, eve, dragon, parts } = state.last;
    // A dragon beaten is `!`, one that got away `~` and how much of it was knocked out.
    const fight = dragon
      ? `${dragon.beaten ? '!' : `~${dragon.down}/${dragon.need}`}+${parts}`
      : '';
    if (!eve)
      nights.push(
        `${booms}/${shells}${fight}${process.argv.includes('--nights') ? ` ${cash}k` : ''}`,
      );
    else {
      console.log(
        `  ${(seconds / 60).toFixed(1)} min  năm ${year} ${PLACES[place % PLACES.length]?.name}: ${nights.join(' ')} | ` +
          `giao thừa ${booms} of ${goalOf(place)}${met ? ' ✓' : ''}${fight}, chain ${chain}, ${cash.toExponential(1)}k, ${Object.values(state.ups).reduce((a, b) => a + b, 0)} upgrades, ${state.slain} dragons`,
      );
      nights = [];
    }
  }
  console.log(`  slowest tick ${slow.toFixed(1)} ms, largest state ${(size / 1024).toFixed(0)} KB`);
  console.log(`  ${JSON.stringify(state.ups)}`);
}
