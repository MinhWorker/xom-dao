/**
 * Makes the levels: `npm run levels -w @xomdao/game-cup-dien`, which writes `server/game/data.ts`.
 * Each is a circuit grown from its sources to its houses, scrambled and then solved: it is kept
 * when it has few answers, starts dark and can be solved with no short circuit. Players' bulbs are
 * kept by a level's place in the list, so add levels at the end of a neighbourhood only with a new
 * `saveVersion`, and never make released ones again.
 */
// biome-ignore lint/style/noRestrictedImports: a tool, which no Game imports
import { writeFileSync } from 'node:fs';
import { flow } from '../server/game/circuit.js';
import { has, keyOf, opposite, SIDES, STEPS, sidesOf, turned, wrap } from '../server/game/hex.js';
import { writeLevel } from '../server/game/levels.js';
import type { Box, Cell, Level, Line } from '../server/game/model.js';
import { cleanWay, solve } from './solve.js';

interface Plan {
  cols: number;
  rows: number;
  /** Cells left out of the block. */
  gaps: number;
  houses: readonly number[];
  bolts: number;
  puddles: number;
  crossings: number;
  gears: number;
  /** Boxes of the circuit given a branch that leads nowhere. */
  spurs: number;
  maxWays: number;
}

/** Each neighbourhood's levels, from its first to its last. */
const plan = (p: Partial<Plan>): Plan => ({
  cols: 4,
  rows: 3,
  gaps: 0,
  houses: [1],
  bolts: 0,
  puddles: 0,
  crossings: 0,
  gears: 0,
  spurs: 0,
  maxWays: 3,
  ...p,
});
const PLANS: Plan[] = [
  // Hẻm Cụt: turn, branch, bolted boxes.
  plan({ cols: 3, rows: 2, gaps: 1, maxWays: 9 }),
  plan({ cols: 3, rows: 3, gaps: 2, houses: [1], maxWays: 9 }),
  plan({ cols: 4, rows: 3, gaps: 3, houses: [2], maxWays: 9 }),
  plan({ cols: 4, rows: 3, gaps: 1, houses: [2], bolts: 1, maxWays: 9 }),
  plan({ cols: 5, rows: 3, gaps: 2, houses: [2], bolts: 1, maxWays: 9 }),
  plan({ cols: 5, rows: 3, gaps: 1, houses: [3], bolts: 1 }),
  plan({ cols: 5, rows: 4, gaps: 4, houses: [3], bolts: 2 }),
  plan({ cols: 6, rows: 4, gaps: 6, houses: [3], bolts: 2 }),
  plan({ cols: 6, rows: 4, gaps: 4, houses: [4], bolts: 2 }),
  plan({ cols: 6, rows: 4, gaps: 3, houses: [4], bolts: 3 }),
  plan({ cols: 7, rows: 4, gaps: 5, houses: [5], bolts: 3 }),
  plan({ cols: 7, rows: 4, gaps: 3, houses: [5], bolts: 3 }),
  // Xóm Trũng: puddles, and branches that must keep out of them.
  plan({ cols: 4, rows: 3, gaps: 1, houses: [1], puddles: 2, maxWays: 6 }),
  plan({ cols: 4, rows: 4, gaps: 3, houses: [2], puddles: 2, spurs: 1, maxWays: 6 }),
  plan({ cols: 5, rows: 4, gaps: 4, houses: [2], puddles: 3, spurs: 2 }),
  plan({ cols: 5, rows: 4, gaps: 3, houses: [3], puddles: 3, spurs: 2, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 5, houses: [3], puddles: 4, spurs: 3, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 4, houses: [3], puddles: 4, spurs: 3, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 2, houses: [4], puddles: 5, spurs: 3, bolts: 2 }),
  plan({ cols: 7, rows: 4, gaps: 5, houses: [4], puddles: 5, spurs: 4, bolts: 1 }),
  plan({ cols: 7, rows: 4, gaps: 3, houses: [4], puddles: 6, spurs: 4, bolts: 2 }),
  plan({ cols: 7, rows: 4, gaps: 2, houses: [5], puddles: 6, spurs: 4, bolts: 2 }),
  plan({ cols: 7, rows: 5, gaps: 7, houses: [5], puddles: 7, spurs: 5, bolts: 2 }),
  plan({ cols: 7, rows: 5, gaps: 5, houses: [5], puddles: 8, spurs: 6, bolts: 2 }),
  // Ngã Ba: two lines that must not touch, and wires that cross.
  plan({ cols: 5, rows: 3, gaps: 1, houses: [1, 1], maxWays: 6 }),
  plan({ cols: 5, rows: 4, gaps: 4, houses: [1, 1], crossings: 1, maxWays: 6 }),
  plan({ cols: 5, rows: 4, gaps: 2, houses: [2, 1], spurs: 1, crossings: 1 }),
  plan({ cols: 6, rows: 4, gaps: 5, houses: [2, 1], spurs: 2, crossings: 1, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 4, houses: [2, 2], spurs: 2, crossings: 1, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 2, houses: [2, 2], spurs: 2, crossings: 2, bolts: 1 }),
  plan({ cols: 7, rows: 4, gaps: 5, houses: [2, 2], spurs: 3, crossings: 2, bolts: 1, puddles: 1 }),
  plan({ cols: 7, rows: 4, gaps: 3, houses: [3, 2], spurs: 3, crossings: 2, bolts: 2, puddles: 1 }),
  plan({ cols: 7, rows: 4, gaps: 2, houses: [3, 2], spurs: 3, crossings: 2, bolts: 2, puddles: 2 }),
  plan({ cols: 7, rows: 5, gaps: 7, houses: [3, 3], spurs: 3, crossings: 2, bolts: 2, puddles: 2 }),
  plan({ cols: 8, rows: 4, gaps: 3, houses: [3, 3], spurs: 4, crossings: 3, bolts: 2, puddles: 2 }),
  plan({ cols: 8, rows: 5, gaps: 9, houses: [3, 3], spurs: 4, crossings: 3, bolts: 2, puddles: 3 }),
  // Xóm Chợ: geared boxes, with everything before.
  plan({ cols: 4, rows: 3, gaps: 1, houses: [1], gears: 1, maxWays: 6 }),
  plan({ cols: 5, rows: 3, gaps: 1, houses: [2], gears: 1, maxWays: 6 }),
  plan({ cols: 5, rows: 4, gaps: 3, houses: [2], gears: 2, puddles: 2, spurs: 1 }),
  plan({ cols: 6, rows: 4, gaps: 4, houses: [3], gears: 2, puddles: 3, spurs: 2, bolts: 1 }),
  plan({ cols: 6, rows: 4, gaps: 3, houses: [2, 1], gears: 2, spurs: 1, crossings: 1 }),
  plan({ cols: 7, rows: 4, gaps: 5, houses: [2, 2], gears: 2, spurs: 2, crossings: 1, puddles: 1 }),
  plan({ cols: 7, rows: 4, gaps: 4, houses: [4], gears: 3, spurs: 3, puddles: 4, bolts: 1 }),
  plan({ cols: 7, rows: 4, gaps: 2, houses: [3, 2], gears: 3, spurs: 2, crossings: 2, puddles: 1 }),
  plan({ cols: 7, rows: 5, gaps: 7, houses: [3, 2], gears: 3, spurs: 3, crossings: 2, puddles: 2 }),
  plan({ cols: 8, rows: 4, gaps: 3, houses: [3, 3], gears: 3, spurs: 3, crossings: 2, puddles: 2 }),
  plan({ cols: 8, rows: 5, gaps: 8, houses: [3, 3], gears: 4, spurs: 4, crossings: 2, puddles: 3 }),
  plan({
    cols: 9,
    rows: 5,
    gaps: 10,
    houses: [4, 3],
    gears: 4,
    spurs: 4,
    crossings: 3,
    puddles: 3,
    bolts: 1,
  }),
];

function randomOf(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A box being laid out: a mask for each line's wire through it. */
interface Lay {
  kind: 'source' | 'house' | 'box';
  line: Line;
  masks: [number, number];
}

function grow(p: Plan, rnd: () => number): Level | null {
  const int = (n: number) => Math.floor(rnd() * n);
  const shuffle = <T>(list: T[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [list[i], list[j]] = [list[j] as T, list[i] as T];
    }
    return list;
  };
  let block: [number, number][] = [];
  for (let c = 0; c < p.cols; c++) {
    for (let r = 0; r < p.rows; r++) block.push([c, r - Math.floor(c / 2)]);
  }
  const near = (q: number, r: number, set: Set<string>) =>
    STEPS.filter(([dq, dr]) => set.has(keyOf(q + dq, r + dr))).length;
  // Gaps nibble at the edge, so the block stays in one piece.
  for (let n = 0; n < p.gaps; n++) {
    const set = new Set(block.map(([q, r]) => keyOf(q, r)));
    const edge = block.filter(([q, r]) => near(q, r, set) <= 4);
    const [q, r] = edge[int(edge.length)] ?? [99, 99];
    block = block.filter((c) => c[0] !== q || c[1] !== r);
  }
  const free = new Set(block.map(([q, r]) => keyOf(q, r)));
  const lay = new Map<string, Lay>();
  const spots = shuffle(block.slice());
  const apart = (a: [number, number], b: [number, number]) => {
    const dq = a[0] - b[0];
    const dr = a[1] - b[1];
    return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
  };
  const sources = p.houses.map((_, line) => {
    const at = spots.find(
      ([q, r]) => near(q, r, free) <= 4 && ![...lay.keys()].some((k) => apart(at2(k), [q, r]) < 3),
    );
    if (at) lay.set(keyOf(...at), { kind: 'source', line: line as Line, masks: [0, 0] });
    return at;
  });
  if (sources.some((s) => !s)) return null;
  const homes: { at: [number, number]; line: Line }[] = [];
  p.houses.forEach((count, line) => {
    for (let n = 0; n < count; n++) {
      const at = spots.find((s) =>
        [...lay.keys()].every(
          (k) => apart(at2(k), s) >= (lay.get(k)?.kind === 'source' && p.cols > 4 ? 3 : 2),
        ),
      );
      if (!at) return;
      lay.set(keyOf(...at), { kind: 'house', line: line as Line, masks: [0, 0] });
      homes.push({ at, line: line as Line });
    }
  });
  if (homes.length < p.houses.reduce((a, b) => a + b, 0)) return null;

  // Each house is joined to its line's circuit by a wandering path.
  let crossed = 0;
  for (const { at, line } of shuffle(homes)) {
    const from = keyOf(...at);
    const cost = new Map<string, number>([[from, 0]]);
    const via = new Map<string, [string, number]>();
    const open = [from];
    const noise = new Map<string, number>();
    let end: string | null = null;
    while (open.length) {
      open.sort((a, b) => (cost.get(a) as number) - (cost.get(b) as number));
      const k = open.shift() as string;
      const here = lay.get(k);
      if (
        k !== from &&
        here &&
        here.line === line &&
        here.kind !== 'house' &&
        here.masks[line] >= 0
      ) {
        if (here.kind === 'source' || here.masks[line] > 0) {
          end = k;
          break;
        }
      }
      const [q, r] = at2(k);
      for (let side = 0; side < SIDES; side++) {
        const [dq, dr] = STEPS[side] as [number, number];
        const n = keyOf(q + dq, r + dr);
        if (!free.has(n)) continue;
        const there = lay.get(n);
        if (there && there.kind !== 'box' && (there.kind !== 'source' || there.line !== line))
          continue;
        // Through the other line's wire only straight across, once each.
        const passing = here?.kind === 'box' && here.line !== line;
        if (passing && via.get(k)?.[1] !== side) continue;
        if (there?.kind === 'box' && there.line !== line) {
          const other = there.masks[there.line];
          if (crossed >= p.crossings || there.masks[line] || sidesOf(other).length !== 2) continue;
          if (has(other, side) || has(other, opposite(side))) continue;
        }
        if (!noise.has(n)) noise.set(n, 1 + rnd() * 2.4);
        const c = (cost.get(k) as number) + (noise.get(n) as number);
        if (c >= (cost.get(n) ?? Number.POSITIVE_INFINITY)) continue;
        cost.set(n, c);
        via.set(n, [k, side]);
        open.push(n);
      }
    }
    if (!end) return null;
    for (let k = end; k !== from; ) {
      const [back, side] = via.get(k) as [string, number];
      const a = lay.get(k) ?? { kind: 'box', line, masks: [0, 0] };
      const b = lay.get(back) ?? { kind: 'box', line, masks: [0, 0] };
      a.masks[line] |= 1 << opposite(side);
      b.masks[line] |= 1 << side;
      if (a.kind === 'box' && a.line !== line) crossed++;
      lay.set(k, a);
      lay.set(back, b);
      k = back;
    }
  }
  if (crossed < p.crossings) return null;

  // Spurs, loose boxes and puddles in what is left.
  const loose = shuffle(block.filter(([q, r]) => !lay.has(keyOf(q, r))));
  const puddles = new Set(loose.slice(0, p.puddles).map((c) => keyOf(...c)));
  if (puddles.size < p.puddles) return null;
  const beside = (k: string, side: number) => {
    const [q, r] = at2(k);
    const [dq, dr] = STEPS[side] as [number, number];
    return keyOf(q + dq, r + dr);
  };
  let spurs = 0;
  for (const [k, it] of shuffle([...lay])) {
    if (spurs >= p.spurs) break;
    if (it.kind !== 'box' || (it.masks[0] && it.masks[1])) continue;
    const own = it.masks[it.line];
    const sides = shuffle(
      [0, 1, 2, 3, 4, 5].filter((side) => {
        const n = beside(k, side);
        if (has(own, side) || puddles.has(n)) return false;
        const there = lay.get(n);
        return !there || !has(there.masks[0] | there.masks[1], opposite(side));
      }),
    );
    if (sidesOf(own).length > 2 || sides[0] === undefined) continue;
    it.masks[it.line] |= 1 << sides[0];
    spurs++;
  }
  if (spurs < p.spurs) return null;

  const SHAPES = [0b1001, 0b0101, 0b0011, 0b10101, 0b1011, 0b1101];
  const cells: Cell[] = [];
  const index = new Map<string, number>();
  const scramble: number[] = [];
  const onWay: boolean[] = [];
  for (const [q, r] of block) {
    const k = keyOf(q, r);
    const it = lay.get(k);
    index.set(k, cells.length);
    onWay.push(it?.kind === 'box');
    scramble.push(0);
    if (puddles.has(k)) cells.push({ kind: 'puddle', q, r });
    else if (it && it.kind !== 'box') {
      cells.push({ kind: it.kind, q, r, line: it.line, arms: it.masks[it.line] });
    } else {
      const wires = it
        ? it.masks.filter(Boolean)
        : [turned(SHAPES[int(SHAPES.length)] as number, int(6))];
      cells.push({ kind: 'box', q, r, wires, goal: 0, bolted: false, gear: -1 });
    }
  }
  const boxes = cells.map((_, i) => i).filter((i) => cells[i]?.kind === 'box');
  let bolts = 0;
  for (const i of shuffle(boxes.filter((b) => onWay[b]))) {
    if (bolts >= p.bolts) break;
    (cells[i] as Box).bolted = true;
    bolts++;
  }
  let gears = 0;
  for (const i of shuffle(boxes.slice())) {
    if (gears >= p.gears) break;
    const a = cells[i] as Box;
    if (a.bolted || a.gear >= 0 || !onWay[i]) continue;
    const mate = shuffle([0, 1, 2, 3, 4, 5])
      .map((side) => index.get(beside(keyOf(a.q, a.r), side)) ?? -1)
      .find((j) => {
        const b = cells[j];
        return b?.kind === 'box' && !b.bolted && b.gear < 0 && (onWay[j] || rnd() < 0.3);
      });
    if (mate === undefined) continue;
    a.gear = mate;
    (cells[mate] as Box).gear = i;
    const by = 1 + int(5);
    scramble[i] = by;
    scramble[mate] = wrap(-by);
    gears++;
  }
  if (gears < p.gears || bolts < p.bolts) return null;
  for (const i of boxes) {
    const b = cells[i] as Box;
    if (b.bolted || b.gear >= 0 || !onWay[i]) continue;
    const turns = [1, 2, 3, 4, 5].filter((t) =>
      b.wires.some((mask) => !b.wires.includes(turned(mask, t))),
    );
    scramble[i] = turns[int(turns.length)] ?? 0;
  }
  const scrambled = cells.map((c, i) =>
    c.kind === 'box' ? { ...c, wires: c.wires.map((m) => turned(m, scramble[i] as number)) } : c,
  );
  return { cells: scrambled, par: 0 };
}

const at2 = (key: string) => key.split(',').map(Number) as [number, number];

/** The level with its answer, or null when it is no good. */
function check(level: Level, maxWays: number) {
  const start = flow(
    level,
    level.cells.map(() => 0),
  );
  if (start.faults.length || start.lit.some(Boolean)) return null;
  const answer = solve(level, { maxWays });
  if (!answer) return null;
  if (!cleanWay(level, answer.turns)) return null;
  const cells = level.cells.map((c, i) =>
    c.kind === 'box' ? { ...c, goal: answer.turns[i] as number } : c,
  );
  // One turn too many costs five more, so par leaves room for one in a long level.
  const par = answer.cost + Math.ceil(answer.cost / 6);
  return { level: { cells, par }, answer };
}

const KEEP = 14;
const lines: string[] = [];
PLANS.forEach((p, n) => {
  const rnd = randomOf(9001 + n * 7919);
  const good: {
    text: string;
    ways: number;
    cost: number;
    nodes: number;
    wrong: number;
    rank: number;
  }[] = [];
  const until = Date.now() + 40_000;
  let tries = 0;
  while (good.length < KEEP && tries < 60_000 && (good.length === 0 || Date.now() < until)) {
    tries++;
    const level = grow(p, rnd);
    const made = level && check(level, p.maxWays);
    if (!made) continue;
    const { ways, cost, nodes } = made.answer;
    const wrong = made.level.cells.filter(
      (c, i) => c.kind === 'box' && c.goal && !(c.gear > i),
    ).length;
    const rank = wrong + Math.log(nodes) * 0.6 - ways * 0.5;
    good.push({ text: writeLevel(made.level), ways, cost, nodes, wrong, rank });
  }
  good.sort((a, b) => a.rank - b.rank);
  // The first levels are gentle; later ones are the ones with the most to get wrong.
  const pick = good[n % 12 < 2 ? Math.floor(good.length / 3) : good.length - 1];
  if (!pick) throw new Error(`no level for plan ${n}`);
  lines.push(pick.text);
  console.log(
    `${String(n + 1).padStart(2)}  ${good.length}/${tries}  ways ${pick.ways}  boxes ${pick.wrong}  turns ${pick.cost}  nodes ${pick.nodes}`,
  );
});
const path = new URL('../server/game/data.ts', import.meta.url);
writeFileSync(
  path,
  `/** The levels, made by \`sim/levels.ts\`; \`readLevel\` in \`levels.ts\` says how they are written. */\nexport const DATA: readonly string[] = [\n${lines.map((l) => `  '${l}',`).join('\n')}\n];\n`,
);
console.log(`wrote ${path.pathname}`);
