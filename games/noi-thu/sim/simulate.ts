/**
 * Plays every level with a quick and a slow player and prints how it goes:
 *   npm run simulate -w @xomdao/game-noi-thu -- [--runs 30]
 * `pairs`: how many could leave at once, on average and at worst before a shuffle; `mixes`: shuffles
 * because none could; `left`: the share of the time left at the end; `lost`: runs out of time.
 */
import { LEVELS } from '../server/game/levels.js';
import { type Event, type State, TICK_RATE } from '../server/game/model.js';
import { deal, newRun, pairsOf, starsFor, step } from '../server/game/rules.js';

const at = process.argv.indexOf('--runs');
const RUNS = at > 0 ? Number(process.argv[at + 1]) : 30;

/** Seconds to find a pair: the more tiles for each pair there is, the longer it takes. */
const search = (state: State, pairs: number, slow: number) =>
  0.8 + (slow * state.cells.filter((c) => c >= 0 && !state.hats[c]).length) / (1 + pairs);

function play(level: number, seed: number, slow: number) {
  const state = newRun(seed);
  deal(state, level);
  const seen = { pairs: 0, looks: 0, mixes: 0, horns: 0, combo: 0 };
  const emit = (e: Event) => {
    if (e.kind === 'mix') seen.mixes++;
    if (e.kind === 'pair') {
      seen.combo = Math.max(seen.combo, e.combo);
      if (e.herd.length) seen.horns++;
    }
  };
  while (state.phase === 'play') {
    const pairs = pairsOf(state);
    seen.pairs += pairs.length;
    seen.looks++;
    const wait = search(state, pairs.length, slow) * (0.6 + Math.random() * 0.8);
    for (let t = 0; t < wait * TICK_RATE; t++) step(state, [], emit);
    const carries = pairs.find((p) => p.some((cell) => state.marks[state.cells[cell] as number]));
    const [a, b] = (carries ?? pairs[Math.floor(Math.random() * pairs.length)]) as [number, number];
    step(state, [{ act: 'pair', a, b }], emit);
  }
  const full = (LEVELS[level]?.seconds ?? 1) * TICK_RATE;
  return { ...seen, left: state.left / full, coins: state.purse, state };
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
console.log(
  'level  size   secs | pairs mixes horns combo | quick left stars coins | slow left lost',
);
LEVELS.forEach((level, i) => {
  const quick = Array.from({ length: RUNS }, (_, k) => play(i, k * 97 + i, 0.35));
  const slow = Array.from({ length: RUNS }, (_, k) => play(i, k * 89 + i, 0.8));
  const show = (n: number, digits = 1, wide = 5) => n.toFixed(digits).padStart(wide);
  console.log(
    `${level.market + 1}-${level.index + 1}  ${`${level.w}x${level.h}`.padStart(5)} ${String(level.seconds).padStart(6)} |`,
    show(mean(quick.map((r) => r.pairs / r.looks))),
    show(mean(quick.map((r) => r.mixes))),
    show(mean(quick.map((r) => r.horns))),
    show(mean(quick.map((r) => r.combo))),
    '|',
    show(mean(quick.map((r) => r.left)), 2, 10),
    show(mean(quick.map((r) => (r.left ? starsFor(level, r.state.left) : 0)))),
    show(mean(quick.map((r) => r.coins)), 0),
    '|',
    show(mean(slow.map((r) => r.left)), 2, 9),
    show(mean(slow.map((r) => (r.left ? 0 : 1))), 2, 4),
  );
});
