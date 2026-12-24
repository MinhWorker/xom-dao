/**
 * Makes the levels: `npm run levels -w @xomdao/game-do-san-ho`, which writes `server/game/levels.ts`. Each reef
 * is grown at random in the shape and of the creatures its `Plan` asks for, and kept only when `solve` gets
 * through it without a guess. Players' pearls are kept by a level's place in the list, so never make released
 * levels again: add new waters at the end.
 */
// biome-ignore lint/style/noRestrictedImports: a tool, which no Game imports
import { spawn } from 'node:child_process';
// biome-ignore lint/style/noRestrictedImports: a tool, which no Game imports
import { writeFileSync } from 'node:fs';
import { pick, random, randomInt, type Seeded } from '@xomdao/solo';
import {
  type Cell,
  inOneRow,
  type Kind,
  type Level,
  levelOf,
  writeLevel,
} from '../server/game/level.js';
import { type Solution, solve, type Way } from '../server/game/logic.js';
import { SHAPES } from './shapes.js';

type Creature = Exclude<Kind, 'coral' | 'clam'>;

interface Plan {
  shape: keyof typeof SHAPES;
  cols: number;
  rows: number;
  /** The part of the cells with an urchin. */
  urchins: number;
  /** How many of each creature there are at most. */
  creatures: Partial<Record<Creature, number>>;
  /** The part of the safe cells that say nothing. */
  clams: number;
  /** How many steps must take two creatures at once, and how many a try: at least and at most. */
  twos: readonly [number, number];
  tries: readonly [number, number];
  /** The creature this level shows first. */
  first?: Creature;
}

const plan = (
  shape: Plan['shape'],
  cols: number,
  rows: number,
  rest: Partial<Omit<Plan, 'shape' | 'cols' | 'rows'>> = {},
): Plan => ({
  shape,
  cols,
  rows,
  urchins: 0.22,
  creatures: {},
  clams: 0,
  twos: [0, 0],
  tries: [0, 0],
  ...rest,
});

const PLANS: Record<string, Plan[]> = {
  bai: [
    plan('hexagon', 4, 4, { urchins: 0.18 }),
    plan('hexagon', 5, 5, { urchins: 0.2 }),
    plan('fish', 8, 6, { urchins: 0.2 }),
    plan('ring', 7, 7, { urchins: 0.2 }),
    plan('heart', 8, 7, { twos: [1, 3], urchins: 0.2 }),
    plan('isles', 9, 8, { twos: [1, 4], clams: 0.05, urchins: 0.2 }),
    plan('shell', 9, 8, { twos: [2, 5], clams: 0.08, urchins: 0.21 }),
    plan('wave', 9, 8, { twos: [2, 6], clams: 0.08, urchins: 0.22 }),
    plan('turtle', 9, 9, { twos: [3, 7], clams: 0.1, urchins: 0.22 }),
    plan('hexagon', 9, 9, { twos: [4, 10], clams: 0.12, urchins: 0.23 }),
  ],
  cua: [
    plan('block', 5, 4, { creatures: { crab: 3 }, first: 'crab', urchins: 0.3 }),
    plan('block', 6, 5, { creatures: { crab: 4 }, urchins: 0.28 }),
    plan('crab', 8, 7, { creatures: { crab: 4 }, urchins: 0.26 }),
    plan('ring', 7, 7, { creatures: { crab: 5 }, twos: [1, 3], urchins: 0.27 }),
    plan('isles', 9, 7, { creatures: { crab: 5 }, twos: [1, 4], clams: 0.08, urchins: 0.27 }),
    plan('block', 8, 6, { creatures: { crab: 5 }, twos: [2, 5], clams: 0.12, urchins: 0.27 }),
    plan('boat', 9, 7, { creatures: { crab: 6 }, twos: [2, 6], clams: 0.12, urchins: 0.26 }),
    plan('hourglass', 8, 8, { creatures: { crab: 7 }, twos: [3, 7], clams: 0.14, urchins: 0.27 }),
    plan('crab', 9, 8, { creatures: { crab: 7 }, twos: [3, 8], clams: 0.16, urchins: 0.27 }),
    plan('block', 9, 8, { creatures: { crab: 8 }, twos: [5, 10], clams: 0.18, urchins: 0.27 }),
  ],
  sua: [
    plan('hexagon', 5, 5, { creatures: { jelly: 2 }, first: 'jelly', urchins: 0.24 }),
    plan('jelly', 6, 6, { creatures: { jelly: 3 }, urchins: 0.25 }),
    plan('ring', 7, 7, { creatures: { jelly: 4 }, twos: [1, 3], urchins: 0.26 }),
    plan('heart', 8, 7, { creatures: { jelly: 5 }, twos: [1, 4], clams: 0.12, urchins: 0.26 }),
    plan('isles', 8, 7, { creatures: { jelly: 5 }, twos: [2, 5], clams: 0.15, urchins: 0.26 }),
    plan('star', 9, 8, { creatures: { jelly: 6 }, twos: [2, 6], clams: 0.15, urchins: 0.26 }),
    plan('jelly', 8, 8, { creatures: { jelly: 6, crab: 2 }, twos: [3, 7], clams: 0.18 }),
    plan('wave', 9, 8, { creatures: { jelly: 7, crab: 3 }, twos: [3, 8], clams: 0.2 }),
    plan('turtle', 9, 9, {
      creatures: { jelly: 7, crab: 3 },
      twos: [4, 9],
      clams: 0.22,
      urchins: 0.25,
    }),
    plan('hexagon', 9, 9, {
      creatures: { jelly: 9, crab: 3 },
      twos: [5, 12],
      clams: 0.25,
      urchins: 0.26,
    }),
  ],
  ca: [
    plan('block', 5, 5, { creatures: { fish: 4 }, first: 'fish', urchins: 0.28 }),
    plan('fish', 8, 6, { creatures: { fish: 5 }, urchins: 0.26 }),
    plan('hexagon', 6, 6, { creatures: { fish: 7 }, twos: [1, 3], clams: 0.1, urchins: 0.28 }),
    plan('star', 9, 8, { creatures: { fish: 8 }, twos: [1, 4], clams: 0.12, urchins: 0.27 }),
    plan('ring', 8, 8, { creatures: { fish: 9 }, twos: [2, 5], clams: 0.14, urchins: 0.27 }),
    plan('wave', 9, 7, {
      creatures: { fish: 9, crab: 2 },
      twos: [2, 6],
      clams: 0.16,
      urchins: 0.26,
    }),
    plan('shell', 8, 8, { creatures: { fish: 10, jelly: 2 }, twos: [3, 7], clams: 0.18 }),
    plan('fish', 9, 8, {
      creatures: { fish: 11, crab: 2 },
      twos: [3, 8],
      clams: 0.2,
      urchins: 0.25,
    }),
    plan('isles', 9, 8, {
      creatures: { fish: 11, jelly: 3 },
      twos: [4, 9],
      clams: 0.22,
      urchins: 0.26,
    }),
    plan('hexagon', 9, 9, {
      creatures: { fish: 14, crab: 2, jelly: 2 },
      twos: [5, 12],
      clams: 0.25,
      urchins: 0.26,
    }),
  ],
  hang: [
    plan('hexagon', 5, 5, { creatures: { octopus: 4 }, first: 'octopus', urchins: 0.34 }),
    plan('ring', 6, 6, { creatures: { star: 5 }, first: 'star', urchins: 0.36 }),
    plan('octopus', 8, 7, { creatures: { octopus: 6, star: 4 }, twos: [0, 2], urchins: 0.33 }),
    plan('star', 8, 7, {
      creatures: { star: 8, octopus: 5 },
      twos: [1, 4],
      clams: 0.1,
      urchins: 0.33,
    }),
    plan('heart', 8, 7, {
      creatures: { octopus: 8, star: 5 },
      twos: [2, 5],
      clams: 0.14,
      urchins: 0.32,
    }),
    plan('isles', 9, 7, {
      creatures: { octopus: 8, star: 7, crab: 2 },
      twos: [2, 6],
      clams: 0.16,
      urchins: 0.32,
    }),
    plan('octopus', 9, 8, {
      creatures: { octopus: 9, star: 7, fish: 3 },
      twos: [3, 7],
      clams: 0.18,
      urchins: 0.31,
    }),
    plan('hourglass', 9, 8, {
      creatures: { octopus: 9, star: 8, jelly: 2 },
      twos: [3, 8],
      clams: 0.2,
      urchins: 0.32,
    }),
    plan('ring', 9, 9, {
      creatures: { octopus: 10, star: 8, fish: 4 },
      twos: [3, 10],
      clams: 0.22,
      urchins: 0.31,
    }),
    plan('hexagon', 9, 9, {
      creatures: { octopus: 12, star: 10, crab: 2, jelly: 1 },
      twos: [4, 13],
      clams: 0.24,
      urchins: 0.3,
    }),
  ],
  vuc: [
    plan('shell', 7, 7, {
      creatures: { octopus: 3, star: 3, fish: 3, crab: 2, jelly: 1 },
      twos: [2, 6],
      tries: [1, 1],
      clams: 0.18,
      urchins: 0.28,
    }),
    plan('boat', 9, 7, {
      creatures: { octopus: 4, star: 4, fish: 4, crab: 2, jelly: 2 },
      twos: [3, 7],
      tries: [1, 2],
      clams: 0.2,
      urchins: 0.28,
    }),
    plan('ring', 8, 8, {
      creatures: { octopus: 4, star: 4, fish: 5, crab: 2, jelly: 2 },
      twos: [3, 8],
      tries: [1, 2],
      clams: 0.24,
      urchins: 0.28,
    }),
    plan('jelly', 8, 8, {
      creatures: { jelly: 8, fish: 6, star: 2 },
      twos: [4, 9],
      tries: [1, 2],
      clams: 0.28,
      urchins: 0.26,
    }),
    plan('turtle', 9, 9, {
      creatures: { octopus: 5, star: 5, fish: 5, crab: 3, jelly: 3 },
      twos: [4, 10],
      tries: [1, 3],
      clams: 0.26,
      urchins: 0.28,
    }),
    plan('crab', 9, 8, {
      creatures: { crab: 8, fish: 6, octopus: 4 },
      twos: [5, 11],
      tries: [1, 3],
      clams: 0.28,
      urchins: 0.28,
    }),
    plan('hourglass', 9, 9, {
      creatures: { octopus: 6, star: 6, fish: 6, crab: 3, jelly: 3 },
      twos: [4, 12],
      tries: [1, 4],
      clams: 0.28,
      urchins: 0.28,
    }),
    plan('octopus', 9, 9, {
      creatures: { octopus: 9, star: 6, fish: 5, crab: 2, jelly: 3 },
      twos: [4, 13],
      tries: [1, 4],
      clams: 0.3,
      urchins: 0.29,
    }),
    plan('star', 9, 9, {
      creatures: { octopus: 5, star: 9, fish: 7, crab: 3, jelly: 3 },
      twos: [4, 14],
      tries: [1, 5],
      clams: 0.32,
      urchins: 0.28,
    }),
    plan('hexagon', 9, 9, {
      creatures: { octopus: 7, star: 7, fish: 8, crab: 4, jelly: 4 },
      twos: [5, 18],
      tries: [1, 6],
      clams: 0.33,
      urchins: 0.28,
    }),
  ],
};

const mostOf = (p: Plan): Way => (p.tries[1] ? 'try' : p.twos[1] ? 'two' : 'one');

function shuffle<T>(rng: Seeded, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function groundOf({ shape, cols, rows }: Plan): Cell[] {
  const cells: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let col = 0; col < cols - (y % 2); col++) {
      const x = col * 2 + (y % 2);
      // From -1 to 1 both ways, to the outer cells' centres.
      const u = x / (cols - 1) - 1;
      const v = (y / (rows - 1)) * 2 - 1;
      if (SHAPES[shape](u, v)) cells.push({ x, y, kind: 'coral', way: 0, open: false });
    }
  }
  // No lone cells sticking out.
  for (;;) {
    const { around } = levelOf(cells);
    const kept = cells.filter((_, i) => (around[i] ?? []).filter((j) => j >= 0).length > 1);
    if (kept.length === cells.length) return cells;
    cells.splice(0, cells.length, ...kept);
  }
}

/** How likely an urchin is to stay with this many beside it. */
const BESIDE = [0.3, 0.85, 0.7, 0.2, 0.03];

/** Lays urchins, more often beside others, so that there is room for the reef to spread. */
function lay(rng: Seeded, cells: Cell[], p: Plan) {
  const { around } = levelOf(cells);
  let left = Math.round(cells.length * p.urchins);
  while (left > 0) {
    const i = randomInt(rng, cells.length);
    const cell = cells[i] as Cell;
    if (cell.kind === null) continue;
    const beside = (around[i] ?? []).filter((j) => cells[j]?.kind === null).length;
    if (random(rng) > (BESIDE[beside] ?? 0)) continue;
    cell.kind = null;
    left--;
  }
}

/** Turns corals into the creatures of the plan, each where it has something to say. */
function people(rng: Seeded, cells: Cell[], p: Plan) {
  const crabs = new Set<number>();
  for (const [kind, most] of Object.entries(p.creatures) as [Creature, number][]) {
    let left = most;
    for (const i of shuffle(
      rng,
      cells.map((_, i) => i),
    )) {
      if (!left) break;
      const cell = cells[i] as Cell;
      if (cell.kind !== 'coral') continue;
      if (kind === 'crab' && crabs.has(cell.y)) continue;
      cell.kind = kind;
      cell.way = kind === 'fish' ? randomInt(rng, 6) : 0;
      const level = levelOf(cells);
      if (!tells(level, i)) {
        cell.kind = 'coral';
        continue;
      }
      if (kind === 'crab') crabs.add(cell.y);
      left--;
    }
  }
}

function tells(level: Level, i: number): boolean {
  const scope = level.scopes[i] as number[];
  const count = level.counts[i] as number;
  const urchins = (level.around[i] as number[]).map((j) => level.cells[j]?.kind === null);
  switch (level.cells[i]?.kind) {
    case 'crab':
      return scope.length >= 3;
    case 'fish':
      return scope.length >= 3 && (count > 0 || i % 4 === 0);
    case 'jelly':
      return scope.length >= 9 && count > 0;
    case 'octopus':
      return count >= 2 && count <= 4 && inOneRow(urchins);
    case 'star':
      return count >= 2 && count <= 4 && !inOneRow(urchins);
    default:
      return true;
  }
}

interface Made {
  cells: Cell[];
  solution: Solution;
  worth: number;
}

const amount = (s: Solution, way: Way) => s.steps.filter((step) => step.way === way).length;

function make(rng: Seeded, p: Plan): Made | null {
  const cells = groundOf(p);
  lay(rng, cells, p);
  people(rng, cells, p);
  const most = mostOf(p);
  const run = () => solve(levelOf(cells), { most });

  // Opens cells until the rest follows.
  const firsts = cells.flatMap((c, i) => (c.kind === (p.first ?? 'coral') ? [i] : []));
  if (!firsts.length) return null;
  const level = levelOf(cells);
  const start = p.first
    ? pick(rng, firsts)
    : (shuffle(rng, firsts).find((i) => level.counts[i] === 0) ?? pick(rng, firsts));
  (cells[start] as Cell).open = true;
  let solution = run();
  let opened = 1;
  const mostOpen = 2 + Math.floor(cells.length / 12);
  while (!solution.solved) {
    if (opened++ > mostOpen) return null;
    const hidden = solution.known.flatMap((k, i) => (k === 0 && cells[i]?.kind ? [i] : []));
    const telling = hidden.filter((i) => cells[i]?.kind !== 'clam' && level.counts[i]);
    (cells[pick(rng, telling.length ? telling : hidden)] as Cell).open = true;
    solution = run();
  }
  // Shuts what was not needed, then takes away what is said twice.
  for (const i of shuffle(
    rng,
    cells.map((_, i) => i),
  )) {
    const cell = cells[i] as Cell;
    if (!cell.open || i === start) continue;
    cell.open = false;
    const now = run();
    if (now.solved) solution = now;
    else cell.open = true;
  }
  let clams = Math.round(cells.length * p.clams);
  for (const i of shuffle(
    rng,
    cells.map((_, i) => i),
  )) {
    if (!clams) break;
    const cell = cells[i] as Cell;
    if (cell.kind !== 'coral' || cell.open || !level.counts[i]) continue;
    cell.kind = 'clam';
    const now = run();
    const fits = now.solved && amount(now, 'two') <= p.twos[1] && amount(now, 'try') <= p.tries[1];
    if (fits) {
      solution = now;
      clams--;
    } else cell.kind = 'coral';
  }
  const twos = amount(solution, 'two');
  const tries = amount(solution, 'try');
  if (twos < p.twos[0] || twos > p.twos[1] || tries < p.tries[0] || tries > p.tries[1]) return null;

  // The best reefs have openings that run far, creatures that matter and few cells given away.
  const floods = solution.floods.filter((n) => n >= 4).sort((a, b) => b - a);
  const kinds = solution.steps.flatMap(({ clues }) => clues.map((i) => cells[i]?.kind));
  const used = kinds.filter((kind) => kind && kind !== 'coral').length / solution.steps.length;
  const wanted = Object.keys(p.creatures);
  const shown = wanted.filter((kind) => kinds.includes(kind as Kind)).length;
  if (p.first && !kinds.includes(p.first)) return null;
  const given = level.cells.filter((c) => c.open).length;
  const start0 = cells.length - solution.floods.reduce((a, b) => a + b, 0);
  const worth =
    Math.min(12, floods[0] ?? 0) * 0.5 +
    Math.min(8, floods[1] ?? 0) * 0.5 +
    Math.min(6, floods[2] ?? 0) * 0.3 +
    (wanted.length ? Math.min(0.7, used) * 9 + (shown / wanted.length) * 5 : 0) +
    (twos / Math.max(1, p.twos[1])) * 4 +
    tries * 1.5 -
    given * 0.8 -
    (start0 / cells.length) * 4;
  return { cells: cells.map((c) => ({ ...c })), solution, worth };
}

/** The best of a plan's reefs; the same ones each time. */
function best(p: Plan, seed: number, enough: number): Made {
  const rng = { rng: seed };
  let out: Made | null = null;
  let kept = 0;
  let tried = 0;
  while (kept < enough && (!out || tried < 5000)) {
    if (++tried > 60_000) throw new Error('no reef fits this plan');
    const now = make(rng, p);
    if (!now) continue;
    kept++;
    if (!out || now.worth > out.worth) out = now;
  }
  const { cells, solution, worth } = out as Made;
  const count = (test: (c: Cell) => unknown) => cells.filter(test).length;
  console.error(
    `${p.shape} ${cells.length}: ${count((c) => !c.kind)} urchins, ${count((c) => c.kind === 'clam')} clams, ${count((c) => c.open)} open; ${solution.steps.length} steps, ${amount(solution, 'two')} by two, ${amount(solution, 'try')} by trying; floods ${solution.floods.filter((f) => f > 3)}; worth ${worth.toFixed(1)}; ${kept} of ${tried}`,
  );
  return out as Made;
}

const enough = Number(process.env.KEEP ?? 40);
const [, , only] = process.argv;
if (only) {
  const zone = Object.keys(PLANS).indexOf(only);
  const made = (PLANS[only] ?? []).map((p, n) => best(p, zone * 100 + n + 1, enough));
  console.log(JSON.stringify(made.map(({ cells }) => writeLevel(cells))));
} else {
  // Each water in a process of its own.
  const made = await Promise.all(
    Object.keys(PLANS).map(async (zone) => {
      const args = [...process.execArgv, process.argv[1] as string, zone];
      const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] });
      let out = '';
      for await (const chunk of child.stdout) out += chunk;
      return [zone, JSON.parse(out) as string[]] as const;
    }),
  );
  const lists = made.map(
    ([zone, levels]) => `  ${zone}: [\n${levels.map((l) => `    '${l}',`).join('\n')}\n  ],`,
  );
  writeFileSync(
    new URL('../server/game/levels.ts', import.meta.url),
    `/** Made by \`npm run levels -w @xomdao/game-do-san-ho\`; \`level.ts\` says how they are written. */\nexport const LEVELS = {\n${lists.join('\n')}\n};\n`,
  );
}
