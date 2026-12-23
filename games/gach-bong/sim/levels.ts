/**
 * Prints `server/game/levels.ts`, which `npm run levels -w @xomdao/game-gach-bong` keeps. For each level it draws boards
 * at random, keeps those with one solution, rates them and takes the one nearest to how hard its place should be.
 */
import { readLevel, type Spot, type Written } from '../server/game/level.js';
import { boxOf, cellsOf, SHAPE_IDS, type Shape, turnsOf } from '../server/game/shapes.js';
import { rate, solve } from './solver.js';

/** What the boards of one level are drawn from. */
interface Plan {
  size: [width: number, height: number];
  /** Pieces by colour. */
  pieces: number[];
  holes?: number;
  laid?: number;
  smudged?: number;
  /** The most cells of a piece, and the fewest. */
  cells?: [least: number, most: number];
  /** Pieces lie in the tray as they go on the board. */
  straight?: boolean;
}

const same = (n: number, plan: Plan): Plan[] => new Array(n).fill(plan);

/** The twelve levels of each house, in order; within one plan they are sorted by how hard they are. */
const HOUSES: Record<string, Plan[]> = {
  hien: [
    { size: [3, 3], pieces: [1], cells: [3, 3], straight: true },
    { size: [3, 3], pieces: [2], cells: [2, 4], straight: true },
    ...same(3, { size: [3, 3], pieces: [2], cells: [3, 4] }),
    ...same(3, { size: [4, 4], pieces: [2], cells: [3, 5] }),
    ...same(4, { size: [4, 4], pieces: [3], cells: [3, 5] }),
  ],
  cafe: [
    ...same(3, { size: [4, 4], pieces: [2], holes: 3, cells: [4, 5] }),
    ...same(4, { size: [4, 4], pieces: [3], holes: 3, cells: [3, 4] }),
    ...same(5, { size: [5, 5], pieces: [3], holes: 5, cells: [4, 5] }),
  ],
  may: [
    ...same(3, { size: [4, 4], pieces: [1, 1], holes: 2, cells: [3, 5] }),
    ...same(4, { size: [5, 5], pieces: [2, 1], holes: 3, cells: [3, 5] }),
    ...same(5, { size: [5, 5], pieces: [2, 2], holes: 3, cells: [4, 5] }),
  ],
  thuoc: [
    ...same(3, { size: [5, 5], pieces: [2, 1], holes: 2, laid: 3, cells: [3, 5] }),
    ...same(4, { size: [5, 5], pieces: [2, 2], holes: 2, laid: 3, cells: [3, 5] }),
    ...same(5, { size: [6, 6], pieces: [3, 2], holes: 4, laid: 4, cells: [4, 5] }),
  ],
  chungcu: [
    ...same(3, { size: [5, 5], pieces: [3], holes: 3, smudged: 3, cells: [4, 5] }),
    ...same(4, { size: [5, 5], pieces: [2, 2], holes: 3, smudged: 4, cells: [4, 5] }),
    ...same(5, { size: [6, 6], pieces: [3, 2], holes: 5, smudged: 5, laid: 2, cells: [4, 5] }),
  ],
  bietthu: [
    ...same(3, { size: [6, 6], pieces: [2, 2, 1], holes: 4, cells: [4, 5] }),
    ...same(4, { size: [6, 6], pieces: [2, 2, 2], holes: 4, laid: 2, smudged: 3, cells: [4, 5] }),
    ...same(5, { size: [7, 7], pieces: [3, 2, 2], holes: 6, laid: 3, smudged: 4, cells: [4, 5] }),
  ],
};

/** How hard the first and the last level of each house should be, by `rate`. */
const HARD: Record<string, [number, number]> = {
  hien: [4, 16],
  cafe: [7, 24],
  may: [7, 26],
  thuoc: [9, 30],
  chungcu: [12, 36],
  bietthu: [14, 44],
};

/** Candidates kept for each level of a plan, and the most boards drawn for a plan. */
const KEPT = 400;
const DRAWS = 30_000;

let seed = 20261224;
/** Mulberry32. */
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const below = (n: number) => Math.floor(random() * n);
const pick = <T>(list: readonly T[]) => list[below(list.length)] as T;

/** A board drawn at random, solved by the way it was made; `null` when the draw came to nothing. */
function draw(plan: Plan): Written | null {
  const [width, height] = plan.size;
  const [least, most] = plan.cells ?? [3, 5];
  const board: string[] = new Array(width * height).fill('.');
  for (let i = 0; i < (plan.holes ?? 0); i++) {
    const free = board.flatMap((c, at) => (c === '.' ? [at] : []));
    board[pick(free)] = '#';
  }
  const taken = board.map((c) => c !== '.');
  const shapes = SHAPE_IDS.filter((id) => {
    const n = cellsOf(id, 0).length;
    return n >= least && n <= most;
  });
  const pieces: { shape: Shape; colour: number; spot: Spot }[] = [];
  for (const [colour, many] of plan.pieces.entries())
    for (let i = 0; i < many; i++) {
      let put = false;
      for (let tries = 0; tries < 60 && !put; tries++) {
        const shape = pick(shapes);
        // Twins of one colour could change places: each colour has a shape once.
        if (pieces.some((p) => p.shape === shape && p.colour === colour)) continue;
        const turn = pick(turnsOf(shape));
        const [w, h] = boxOf(shape, turn);
        if (w > width || h > height) continue;
        const x = below(width - w + 1);
        const y = below(height - h + 1);
        const at = cellsOf(shape, turn).map(([u, v]) => (y + v) * width + x + u);
        if (at.some((j) => taken[j])) continue;
        for (const j of at) taken[j] = true;
        pieces.push({ shape, colour, spot: [x, y, turn] });
        put = true;
      }
      if (!put) return null;
    }
  for (let i = 0; i < (plan.laid ?? 0); i++) {
    const free = taken.flatMap((t, at) => (t ? [] : [at]));
    if (!free.length) return null;
    const at = pick(free);
    taken[at] = true;
    board[at] = 'abc'[below(plan.pieces.length)] as string;
  }
  const lines = plan.pieces.flatMap((_, c) => [
    ...Array.from({ length: width }, (_, x) => `c${x}${'abc'[c]}`),
    ...Array.from({ length: height }, (_, y) => `r${y}${'abc'[c]}`),
  ]);
  const smudged: string[] = [];
  while (smudged.length < (plan.smudged ?? 0)) {
    const line = pick(lines);
    if (!smudged.includes(line)) smudged.push(line);
  }
  const lying = pieces.map(({ shape, spot }) => {
    const others = turnsOf(shape).filter((t) => t !== spot[2]);
    return plan.straight || !others.length ? spot[2] : pick(others);
  });
  return {
    board: Array.from({ length: height }, (_, y) =>
      board.slice(y * width, (y + 1) * width).join(''),
    ),
    pieces: pieces.map(
      ({ shape, colour, spot }, i) => `${shape} ${'abc'[colour]} ${lying[i]} ${spot.join(' ')}`,
    ),
    ...(smudged.length && { smudged }),
  };
}

const lines: string[] = [];
for (const [house, plans] of Object.entries(HOUSES)) {
  const chosen: { level: Written; hard: number }[] = [];
  for (let i = 0; i < plans.length; ) {
    const plan = plans[i] as Plan;
    let run = 1;
    while (plans[i + run] === plan) run++;
    const pool = new Map<string, { level: Written; hard: number }>();
    let drawn = 0;
    for (; pool.size < KEPT * run && drawn < DRAWS; drawn++) {
      const written = draw(plan);
      if (!written) continue;
      const level = readLevel(written);
      const all = solve(level);
      if (all.length !== 1) continue;
      pool.set(written.board.join('/') + written.pieces.join('/'), {
        level: written,
        hard: rate(level),
      });
    }
    const [from, to] = HARD[house] as [number, number];
    const left = [...pool.values()];
    for (let k = 0; k < run; k++) {
      const wish = from + ((to - from) * (i + k)) / (plans.length - 1);
      const off = (one: { hard: number }) => Math.abs(one.hard - wish);
      const one = left.reduce((a, b) => (off(b) < off(a) ? b : a));
      left.splice(left.indexOf(one), 1);
      chosen.push(one);
    }
    chosen.push(...chosen.splice(i).sort((a, b) => a.hard - b.hard));
    console.error(
      `${house} ${i + 1}-${i + run}: ${pool.size} of ${drawn} draws, hard ${chosen
        .slice(-run)
        .map((c) => c.hard.toFixed(1))
        .join(' ')}`,
    );
    i += run;
  }
  lines.push(`  ${house}: [`);
  for (const { level } of chosen) lines.push(`    ${JSON.stringify(level)},`);
  lines.push('  ],');
}

console.log(`/** Every level, by house. Made by \`npm run levels -w @xomdao/game-gach-bong\` (\`sim/levels.ts\`). */
import type { Written } from './level.js';

export const LEVELS = {
${lines.join('\n')}
} satisfies Record<string, Written[]>;`);
