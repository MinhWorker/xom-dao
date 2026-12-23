/**
 * Plays runs with no server at several speeds of hand, and prints how long they last and what
 * they score, to tune `server/game/tuning.ts`.
 *
 *   npm run simulate -w @xomdao/game-ban-trung -- [--runs 10] [--seconds 0.8,1.4,2.2] [--slip 1.5]
 */
import { type Input, type State, TICK_RATE } from '../server/game/model.js';
import { choose } from '../server/game/player.js';
import { canFire, newRun, step } from '../server/game/rules.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const runs = Number(arg('runs', '10'));
/** How far off the aim is, in degrees (standard deviation). */
const slip = Number(arg('slip', '1.5'));

function play(seed: number, seconds: number): State & { minutes: number } {
  const state = newRun(seed);
  let wait = seconds * TICK_RATE;
  let tick = 0;
  for (; !state.over && tick < 30 * 60 * TICK_RATE; tick++) {
    let input: Input | null = null;
    if (--wait <= 0 && canFire(state)) {
      input = choose(state, 300);
      if (input?.act === 'fire') {
        wait = seconds * TICK_RATE;
        const off = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * slip * 100;
        input.aim = Math.max(-7800, Math.min(7800, Math.round(input.aim + off)));
      }
    }
    step(state, input ? [input] : [], () => {});
  }
  return { ...state, minutes: tick / TICK_RATE / 60 };
}

const mid = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
for (const seconds of arg('seconds', '0.8,1.4,2.2').split(',').map(Number)) {
  const all = Array.from({ length: runs }, (_, i) => play(i + 1, seconds));
  const minutes = all.map((r) => r.minutes);
  console.log(
    `${seconds}s a shot: ${mid(minutes).toFixed(1)} min (${Math.min(...minutes).toFixed(1)}–${Math.max(...minutes).toFixed(1)}), level ${mid(all.map((r) => r.level))}, score ${mid(all.map((r) => r.score))}`,
  );
}
