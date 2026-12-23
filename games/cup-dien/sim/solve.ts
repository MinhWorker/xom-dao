/** Finds every way to light a level: the cheapest one is its answer and gives its par. */
import { allLit, besides, flow, wiresOf } from '../server/game/circuit.js';
import { has, opposite, SIDES, wrap } from '../server/game/hex.js';
import type { Box, Level, Line } from '../server/game/model.js';

export interface Solved {
  /** How many different live circuits light every house. */
  ways: number;
  cost: number;
  turns: number[];
  /** Places the search went through: how much there is to get wrong. */
  nodes: number;
}

interface Search {
  /** The turn of each box that has been decided, else -1. */
  turns: Int8Array;
  /** Sides an undecided box must not reach, as a mask. */
  barred: Uint8Array;
  /** The line of each wire with current, 2 for none: `cell * 2 + wire`. */
  line: Uint8Array;
  cost: number;
}

const cost = (box: Box, turns: number) => (box.gear >= 0 ? Math.min(turns, SIDES - turns) : turns);

export function solve(level: Level, { maxNodes = 200_000, maxWays = 40 } = {}): Solved | null {
  const { cells } = level;
  const beside = besides(level);
  const wires = cells.map((cell) =>
    Array.from({ length: SIDES }, (_, t) => wiresOf(cell, cell.kind === 'box' ? t : 0)),
  );
  const found = new Set<string>();
  let best: { cost: number; turns: number[] } | null = null;
  let nodes = 0;
  let over = false;
  type Edge = [cell: number, side: number, line: Line];

  const at = (i: number, t: number) => wires[i]?.[t] ?? [];
  const all = (i: number, t: number) => at(i, t).reduce((m, w) => m | w, 0);
  const options = (i: number): number[] => {
    const box = cells[i] as Box;
    if (box.bolted) return [0];
    const seen = new Set<string>();
    const out: number[] = [];
    for (let t = 0; t < SIDES; t++) {
      const key = at(i, t).join('+');
      if (box.gear < 0 && seen.has(key)) continue;
      seen.add(key);
      out.push(t);
    }
    return out;
  };

  /** A house can still be reached: its wire meets current, or a box nobody has decided. */
  function hopeful(s: Search): boolean {
    return cells.every((cell, i) => {
      if (cell.kind !== 'house') return true;
      if (s.line[i * 2] !== 2) return s.line[i * 2] === cell.line;
      for (let side = 0; side < SIDES; side++) {
        if (!has(cell.arms, side)) continue;
        const j = beside[i * SIDES + side] as number;
        const next = cells[j];
        if (!next || next.kind === 'puddle') continue;
        if (next.kind !== 'box') return true;
        if ((s.turns[j] as number) < 0) return true;
        if (has(all(j, s.turns[j] as number), opposite(side))) return true;
      }
      return false;
    });
  }

  function visit(s: Search, queue: Edge[]) {
    if (over) return;
    if (++nodes > maxNodes) {
      over = true;
      return;
    }
    while (queue.length) {
      const [i, side, line] = queue.pop() as Edge;
      const j = beside[i * SIDES + side] as number;
      const next = cells[j];
      if (!next) continue;
      if (next.kind === 'puddle') return;
      const back = opposite(side);
      if (next.kind === 'box' && (s.turns[j] as number) < 0) {
        // Either it stays apart from this wire, or it is turned to meet it.
        const apart = { ...s, barred: s.barred.slice() };
        apart.barred[j] = (apart.barred[j] as number) | (1 << back);
        for (const t of options(j)) {
          if (!has(all(j, t), back) || all(j, t) & (s.barred[j] as number)) continue;
          const met: Search = {
            turns: s.turns.slice(),
            barred: s.barred,
            line: s.line.slice(),
            cost: s.cost + cost(next, t),
          };
          met.turns[j] = t;
          if (next.gear >= 0) {
            const p = next.gear;
            if (all(p, wrap(-t)) & (s.barred[p] as number)) continue;
            met.turns[p] = wrap(-t);
          }
          visit(met, [...queue, [i, side, line]]);
        }
        if (options(j).some((t) => !(all(j, t) & (apart.barred[j] as number)))) {
          visit({ ...apart, turns: s.turns.slice(), line: s.line.slice() }, queue);
        }
        return;
      }
      const list = wires[j]?.[next.kind === 'box' ? (s.turns[j] as number) : 0] as number[];
      const v = list.findIndex((mask) => has(mask, back));
      if (v < 0) continue;
      const had = s.line[j * 2 + v] as number;
      if (had !== 2 && had !== line) return;
      if (had === line) continue;
      s.line[j * 2 + v] = line;
      for (let out = 0; out < SIDES; out++) {
        if (out !== back && has(list[v] as number, out)) queue.push([j, out, line]);
      }
    }
    if (!hopeful(s)) return;
    finish(s);
  }

  /** Every live wire is settled: the boxes left turn as little as they can. */
  function finish(s: Search) {
    const turns = [...s.turns];
    let sum = s.cost;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell?.kind !== 'box') {
        turns[i] = 0;
        continue;
      }
      if ((turns[i] as number) >= 0) continue;
      let pick = -1;
      for (const t of options(i)) {
        if (all(i, t) & (s.barred[i] as number)) continue;
        if (cell.gear >= 0 && all(cell.gear, wrap(-t)) & (s.barred[cell.gear] as number)) continue;
        if (pick < 0 || cost(cell, t) < cost(cell, pick)) pick = t;
      }
      if (pick < 0) return;
      turns[i] = pick;
      if (cell.gear >= 0) turns[cell.gear] = wrap(-pick);
      sum += cost(cell, pick);
    }
    const now = flow(level, turns);
    if (!allLit(level, now)) return;
    found.add(
      now.live
        .map((list, i) => (list.some(Boolean) ? at(i, turns[i] as number).join('+') : ''))
        .join('|'),
    );
    if (found.size > maxWays) over = true;
    if (!best || sum < best.cost) best = { cost: sum, turns };
  }

  const start: Search = {
    turns: new Int8Array(cells.length).fill(-1),
    barred: new Uint8Array(cells.length),
    line: new Uint8Array(cells.length * 2).fill(2),
    cost: 0,
  };
  const queue: Edge[] = [];
  cells.forEach((cell, i) => {
    if (cell.kind !== 'source') return;
    start.line[i * 2] = cell.line;
    for (let side = 0; side < SIDES; side++)
      if (has(cell.arms, side)) queue.push([i, side, cell.line]);
  });
  visit(start, queue);
  if (over || !best) return null;
  const { cost: least, turns } = best as { cost: number; turns: number[] };
  return { ways: found.size, cost: least, turns, nodes };
}

/** Whether the answer can be reached turn by turn with no short circuit on the way. */
export function cleanWay(level: Level, goal: readonly number[], maxTries = 4000): number[] | null {
  const { cells } = level;
  const seen = new Set<string>();
  const path: number[] = [];
  let tries = 0;
  function go(turns: number[]): boolean {
    const moves: { cell: number; live: number }[] = [];
    const { live } = flow(level, turns);
    let done = true;
    cells.forEach((cell, i) => {
      if (cell.kind !== 'box' || turns[i] === goal[i]) return;
      done = false;
      const left = wrap((goal[i] as number) - (turns[i] as number));
      // Of two geared boxes, turn the one that gets there sooner.
      if (cell.gear >= 0 && (left > 3 || (left === 3 && i > cell.gear))) return;
      moves.push({ cell: i, live: live[i]?.some(Boolean) ? 1 : 0 });
    });
    if (done) return true;
    for (const { cell } of moves.sort((a, b) => a.live - b.live)) {
      const next = turns.slice();
      next[cell] = wrap((next[cell] as number) + 1);
      const { gear } = cells[cell] as Box;
      if (gear >= 0) next[gear] = wrap((next[gear] as number) - 1);
      const key = next.join('');
      if (seen.has(key) || ++tries > maxTries) continue;
      seen.add(key);
      if (flow(level, next).faults.length) continue;
      path.push(cell);
      if (go(next)) return true;
      path.pop();
    }
    return false;
  }
  return go(cells.map(() => 0)) ? path : null;
}
