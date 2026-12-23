/** Where the current goes: from the sources, along the wires that meet, into the houses. */
import { has, keyOf, opposite, SIDES, STEPS, turned } from './hex.js';
import type { Cell, Level, Line } from './model.js';

/** The end of a wire where a short circuit sparks. */
export interface Fault {
  cell: number;
  side: number;
}

/** A wire with current: how many wires from the source, and of which line. */
export interface Live {
  line: Line;
  far: number;
}

export interface Flow {
  /** By cell, then by its wire (a source and a house have one). `null`: no current. */
  live: (Live | null)[][];
  /** Lit houses, by cell. */
  lit: boolean[];
  faults: Fault[];
  /** The cells whose circuit breaker a fault has thrown. */
  dead: boolean[];
}

const neighbours = new WeakMap<Level, Int8Array>();

/** The cell on each side of each cell, -1 for none. */
export function besides(level: Level): Int8Array {
  let table = neighbours.get(level);
  if (!table) {
    const at = new Map(level.cells.map(({ q, r }, i) => [keyOf(q, r), i]));
    table = new Int8Array(level.cells.length * SIDES);
    level.cells.forEach(({ q, r }, i) => {
      STEPS.forEach(([dq, dr], side) => {
        (table as Int8Array)[i * SIDES + side] = at.get(keyOf(q + dq, r + dr)) ?? -1;
      });
    });
    neighbours.set(level, table);
  }
  return table;
}

/** The sides each wire of a cell reaches after `turns`. */
export function wiresOf(cell: Cell, turns = 0): readonly number[] {
  if (cell.kind === 'puddle') return [];
  if (cell.kind !== 'box') return [cell.arms];
  return turns ? cell.wires.map((mask) => turned(mask, turns)) : cell.wires;
}

export function flow(level: Level, turns: readonly number[]): Flow {
  const { cells } = level;
  const beside = besides(level);
  const wires = cells.map((cell, i) => wiresOf(cell, turns[i]));
  const live: (Live | null)[][] = wires.map((w) => w.map(() => null));
  const faults: Fault[] = [];
  // Each source's circuit; two that touch become one, and a fault throws all of it.
  const circuits: number[] = [];
  const root = (c: number): number => (circuits[c] === c ? c : root(circuits[c] as number));
  const owner: number[][] = wires.map((w) => w.map(() => -1));
  const thrown = new Set<number>();
  const queue: [cell: number, wire: number][] = [];
  cells.forEach((cell, i) => {
    if (cell.kind !== 'source') return;
    (live[i] as (Live | null)[])[0] = { line: cell.line, far: 0 };
    (owner[i] as number[])[0] = circuits.length;
    circuits.push(circuits.length);
    queue.push([i, 0]);
  });
  for (let head = 0; head < queue.length; head++) {
    const [i, w] = queue[head] as [number, number];
    const here = live[i]?.[w] as Live;
    const mine = owner[i]?.[w] as number;
    for (let side = 0; side < SIDES; side++) {
      if (!has(wires[i]?.[w] as number, side)) continue;
      const j = beside[i * SIDES + side] as number;
      if (j < 0) continue;
      if (cells[j]?.kind === 'puddle') {
        faults.push({ cell: i, side });
        thrown.add(mine);
        continue;
      }
      const back = opposite(side);
      const v = (wires[j] as readonly number[]).findIndex((mask) => has(mask, back));
      if (v < 0) continue;
      const there = live[j]?.[v];
      if (!there) {
        (live[j] as (Live | null)[])[v] = { line: here.line, far: here.far + 1 };
        (owner[j] as number[])[v] = mine;
        queue.push([j, v]);
        continue;
      }
      const theirs = owner[j]?.[v] as number;
      if (there.line !== here.line && i < j) {
        faults.push({ cell: i, side });
        thrown.add(mine);
      }
      circuits[root(mine)] = root(theirs);
    }
  }
  const off = new Set([...thrown].map(root));
  const dead = cells.map(() => false);
  live.forEach((list, i) => {
    list.forEach((it, w) => {
      if (!it || !off.has(root(owner[i]?.[w] as number))) return;
      list[w] = null;
      dead[i] = true;
    });
  });
  const lit = cells.map((cell, i) => cell.kind === 'house' && live[i]?.[0]?.line === cell.line);
  return { live, lit, faults, dead };
}

export const allLit = (level: Level, { lit, faults }: Flow) =>
  faults.length === 0 && level.cells.every((cell, i) => cell.kind !== 'house' || lit[i]);
