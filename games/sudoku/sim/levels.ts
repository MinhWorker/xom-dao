/**
 * Writes `server/game/levels.ts`: `npm run levels -w @xomdao/game-sudoku`. Digits are taken out of a full grid in
 * pairs across its middle, as newspapers do, for as long as the rest can be reasoned out with what the grade allows.
 */
import { CELLS, candidates, digitsOf } from '../server/game/board.js';
import { solve, TIER } from '../server/game/logic.js';

const EACH = 30;
/** What a grade needs and may need, and how many digits it may start from. */
const PLANS = [
  { id: 'de', least: 0, most: TIER.box, givens: [36, 42] },
  { id: 'vua', least: TIER.cell, most: TIER.cell, givens: [28, 34] },
  { id: 'kho', least: TIER.locked, most: TIER.locked, givens: [24, 30] },
  { id: 'rat-kho', least: TIER.pair, most: TIER.triple, givens: [23, 29] },
  { id: 'cao-thu', least: TIER.fish, most: TIER.fish, givens: [22, 28] },
] as const;

let seed = 20261225;
/** A repeatable random number below `n` (mulberry32). */
function below(n: number): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % n;
}

function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = below(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** A full grid, filled at random where the fewest digits fit. */
function full(grid: number[] = Array(CELLS).fill(0)): number[] | null {
  const options = candidates(grid);
  let best = -1;
  let fewest = 10;
  for (let cell = 0; cell < CELLS; cell++) {
    if (grid[cell]) continue;
    const n = digitsOf(options[cell] ?? 0).length;
    if (n < fewest) {
      fewest = n;
      best = cell;
    }
  }
  if (best < 0) return grid;
  for (const digit of shuffled(digitsOf(options[best] ?? 0))) {
    const done = full(grid.with(best, digit));
    if (done) return done;
  }
  return null;
}

function make({ least, most, givens: [low, high] }: (typeof PLANS)[number]) {
  const grid = full() as number[];
  const target = low + below(high - low + 1);
  let left = CELLS;
  for (const cell of shuffled([...Array(41).keys()])) {
    const twin = CELLS - 1 - cell;
    const without = grid.with(cell, 0).with(twin, 0);
    const taken = cell === twin ? 1 : 2;
    if (left - taken < target || !solve(without, most)) continue;
    grid.splice(0, CELLS, ...without);
    left -= taken;
  }
  const solved = solve(grid, most);
  if (!solved || solved.tier < least || left > high) return null;
  return { written: grid.map((d) => d || '.').join(''), work: solved.work, left };
}

const lines = PLANS.map((plan) => {
  const made: NonNullable<ReturnType<typeof make>>[] = [];
  let tries = 0;
  while (made.length < EACH) {
    tries++;
    const level = make(plan);
    if (level) made.push(level);
  }
  made.sort((a, b) => a.work - b.work);
  console.error(
    `${plan.id}: ${tries} tries, ${made.map((m) => m.left).join(' ')}; work ${made[0]?.work}-${made.at(-1)?.work}`,
  );
  return `  '${plan.id}': [\n${made.map((m) => `    '${m.written}',`).join('\n')}\n  ],`;
});
console.log(
  `/** Made by \`npm run levels -w @xomdao/game-sudoku\`: the givens of each level, row after row. */\nexport const LEVELS = {\n${lines.join('\n')}\n} as const;`,
);
