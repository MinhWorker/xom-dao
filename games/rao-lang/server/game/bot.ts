/**
 * The computer: looks a few moves ahead at its own steps and at the fences that lengthen a way
 * home, taking every other player to be against it. The work is counted in positions, never time.
 */
import type { Rng } from '@xomdao/sdk';
import { type BotLevel, CELLS, SIZE, SLOTS, type State } from './model.js';
import { distances, hasRoom, isHome, LOST, slotAt, stepsFrom, toggle, wallsOf } from './rules.js';

export type BotMove = { to: number } | { slot: number };

interface Skill {
  /** Moves looked ahead, with two players and with more. */
  depth: number;
  crowd: number;
  /** Fences tried at the first move and later on. */
  wide: number;
  narrow: number;
  /** How far off its reading of a move can be, in steps. */
  noise: number;
}

const SKILLS: Record<BotLevel, Skill> = {
  easy: { depth: 1, crowd: 1, wide: 10, narrow: 0, noise: 2.6 },
  normal: { depth: 2, crowd: 2, wide: 14, narrow: 6, noise: 0.5 },
  hard: { depth: 4, crowd: 3, wide: 22, narrow: 7, noise: 0.05 },
};
/** Positions looked at before the search settles for what it has. */
const BUDGET = 14000;
const WIN = 1000;
/** What a fence in hand is worth, in steps. */
const FENCE_WORTH = 0.35;

/** The yard the search moves about on and puts back. */
class Yard {
  readonly walls;
  readonly taken: Set<number>;
  readonly cells: number[];
  readonly left: number[];
  readonly edges;
  /** The runners still here, in the order of turns from the one who thinks. */
  readonly size: number;
  /** Steps home from every plot, per runner; `null` once a fence changed. */
  private readonly maps: Uint8Array[];
  nodes = 0;

  constructor(state: State) {
    const order = state.runners
      .map((_, i) => state.runners[(state.turn + i) % state.runners.length])
      .filter((r) => r !== undefined && !r.left) as State['runners'];
    this.walls = wallsOf(state.fences);
    this.taken = new Set(state.fences.map((f) => f.slot));
    this.cells = order.map((r) => r.cell);
    this.left = order.map((r) => r.fences);
    this.edges = order.map((r) => r.edge);
    this.size = order.length;
    this.maps = this.edges.map((edge) => distances(this.walls, edge));
  }

  /** How far runner `i` is from its pen. */
  far = (i: number) => (this.maps[i] as Uint8Array)[this.cells[i] as number] as number;

  steps(i: number) {
    const map = this.maps[i] as Uint8Array;
    return stepsFrom(
      this.walls,
      this.cells[i] as number,
      this.cells.filter((_, j) => j !== i),
    ).sort((a, b) => (map[a] as number) - (map[b] as number));
  }

  /** Builds a fence for runner `i` and runs `then`, unless it shuts anyone in; then takes it down. */
  withFence<T>(i: number, slot: number, then: () => T): T | null {
    toggle(this.walls, slot);
    const before = this.maps.slice();
    let open = true;
    for (let j = 0; j < this.size && open; j++) {
      const map = distances(this.walls, this.edges[j] as (typeof this.edges)[number]);
      this.maps[j] = map;
      open = map[this.cells[j] as number] !== LOST;
    }
    this.taken.add(slot);
    this.left[i] = (this.left[i] as number) - 1;
    const result = open ? then() : null;
    this.left[i] = (this.left[i] as number) + 1;
    this.taken.delete(slot);
    for (const [j, map] of before.entries()) this.maps[j] = map;
    toggle(this.walls, slot);
    return result;
  }

  /** The fences that stand across a shortest way home of runner `i`. */
  across(i: number): number[] {
    const map = this.maps[i] as Uint8Array;
    const slots: number[] = [];
    const seen = new Set([this.cells[i] as number]);
    for (const cell of seen) {
      for (const [way, step] of [-SIZE, 1, SIZE, -1].entries()) {
        const next = cell + step;
        if ((this.walls[cell] as number) & (1 << way)) continue;
        if ((map[next] as number) >= (map[cell] as number)) continue;
        seen.add(next);
        const low = Math.min(cell, next);
        const row = Math.floor(low / SIZE);
        const col = low % SIZE;
        const upright = way === 1 || way === 3;
        for (const back of [0, 1]) {
          const r = upright ? row - back : row;
          const c = upright ? col : col - back;
          if (r < 0 || c < 0 || r >= SIZE - 1 || c >= SIZE - 1) continue;
          slots.push(slotAt(r, c, upright));
        }
      }
    }
    return slots;
  }

  /** The `most` fences of runner `i` that gain it the most steps on the others. */
  fences(i: number, most: number, everywhere: boolean): number[] {
    if (!this.left[i] || !most) return [];
    const slots = everywhere
      ? Array.from({ length: SLOTS }, (_, slot) => slot)
      : [
          ...new Set(
            Array.from({ length: this.size }, (_, j) => j).flatMap((j) =>
              j === i ? [] : this.across(j),
            ),
          ),
        ];
    const before = this.standing(i);
    const rated: { slot: number; gain: number }[] = [];
    for (const slot of slots) {
      if (!hasRoom(this.taken, slot)) continue;
      const after = this.withFence(i, slot, () => this.standing(i));
      if (after !== null) rated.push({ slot, gain: after - before });
    }
    rated.sort((a, b) => b.gain - a.gain);
    return rated.slice(0, most).map((r) => r.slot);
  }

  /** How well runner `i` stands, in steps: mostly against whoever is nearest home. */
  standing(i: number) {
    let near = LOST;
    let sum = 0;
    let fences = 0;
    for (let j = 0; j < this.size; j++) {
      if (j === i) continue;
      const far = this.far(j);
      near = Math.min(near, far);
      sum += far;
      fences += this.left[j] as number;
    }
    const others = this.size - 1;
    const rivals = others > 1 ? near * 0.75 + (sum / others) * 0.25 : near;
    return rivals - this.far(i) + ((this.left[i] as number) - fences / others) * FENCE_WORTH;
  }
}

/** What the thinker (runner 0) makes of the yard with runner `turn` to move. */
function search(
  yard: Yard,
  turn: number,
  depth: number,
  skill: Skill,
  low: number,
  high: number,
): number {
  yard.nodes++;
  if (depth === 0 || yard.nodes > BUDGET) return yard.standing(0) + (turn === 0 ? 0.5 : -0.5);
  const mine = turn === 0;
  const from = yard.cells[turn] as number;
  const next = (turn + 1) % yard.size;
  let best = mine ? -Infinity : Infinity;
  let alpha = low;
  let beta = high;
  const take = (score: number) => {
    if (mine) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    return alpha >= beta;
  };
  for (const to of yard.steps(turn)) {
    const home = isHome(to, yard.edges[turn] as 0);
    if (home) return mine ? WIN + depth : -WIN - depth;
    yard.cells[turn] = to;
    const score = search(yard, next, depth - 1, skill, alpha, beta);
    yard.cells[turn] = from;
    if (take(score)) return best;
  }
  for (const slot of yard.fences(turn, skill.narrow, false)) {
    const score = yard.withFence(turn, slot, () =>
      search(yard, next, depth - 1, skill, alpha, beta),
    );
    if (score !== null && take(score)) return best;
  }
  return Number.isFinite(best) ? best : search(yard, next, depth - 1, skill, low, high);
}

/** The move of whoever's turn it is, who must be able to make one. */
export function botMove(state: State, rng: Rng, level: BotLevel): BotMove {
  const skill = SKILLS[level];
  const yard = new Yard(state);
  const depth = yard.size > 2 ? skill.crowd : skill.depth;
  const from = yard.cells[0] as number;
  const far = yard.far(0);
  let best: BotMove | null = null;
  let top = -Infinity;
  const take = (move: BotMove, score: number) => {
    const read = score + (rng() - 0.5) * 2 * skill.noise;
    if (read <= top) return;
    top = read;
    best = move;
  };
  const next = 1 % yard.size;
  for (const to of yard.steps(0)) {
    if (isHome(to, yard.edges[0] as 0)) return { to };
    yard.cells[0] = to;
    // Of moves that come to the same, the one that gets nearer home, so that it never dithers.
    const nearer = (far - yard.far(0)) * 0.3;
    const score = search(yard, next, depth - 1, skill, -Infinity, Infinity) + nearer;
    yard.cells[0] = from;
    take({ to }, score);
  }
  for (const slot of yard.fences(0, skill.wide, true)) {
    const floor = top - skill.noise * 2;
    const score = yard.withFence(0, slot, () =>
      search(yard, next, depth - 1, skill, floor, Infinity),
    );
    if (score !== null) take({ slot }, score);
  }
  if (best) return best;
  for (let slot = 0; slot < SLOTS; slot++)
    if (hasRoom(yard.taken, slot) && yard.withFence(0, slot, () => true)) return { slot };
  return { to: from % CELLS };
}
