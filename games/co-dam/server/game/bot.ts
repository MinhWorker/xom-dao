/**
 * The computer: an alpha-beta search over material (a king is worth about three men), men
 * pushing forward, holding the back row and the middle. Captures still pending at the horizon
 * are played out. It deepens step by step until its level's depth or node budget, so the work
 * is counted, never timed, and a move stays well under the server's hook limit. The search runs
 * on its own compact board (made and unmade in place); `rules.ts` stays the referee.
 */
import type { Rng } from '@xomdao/sdk';
import { type BotLevel, type Move, SIZE, type Side } from './model.js';

const MAN = 100;
const KING = 300;
const WIN = 100_000;

/** How deep each level looks (plies), how many positions it may visit and how much noise
 * blurs its choice. */
const LEVELS: Record<BotLevel, { depth: number; nodes: number; noise: number }> = {
  easy: { depth: 2, nodes: 800, noise: 70 },
  normal: { depth: 4, nodes: 3_000, noise: 15 },
  hard: { depth: 10, nodes: 7_000, noise: 2 },
};

/** +1 a black man, +2 a black king, -1 a white man, -2 a white king, 0 empty. */
type Cells = Int8Array;
const BLACK = 1;

const toCells = (board: string): Cells =>
  Int8Array.from(board, (c) =>
    c === 'b' ? 1 : c === 'B' ? 2 : c === 'w' ? -1 : c === 'W' ? -2 : 0,
  );

const DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

/** Every move of `side` (+1 Black, -1 White), captures first. */
function generate(cells: Cells, side: number): Move[] {
  const caps: Move[] = [];
  const steps: Move[] = [];
  for (let from = 0; from < 64; from++) {
    const v = cells[from] as number;
    if (v === 0 || Math.sign(v) !== side) continue;
    const king = Math.abs(v) === 2;
    const fwd = side === BLACK ? -1 : 1;
    const crown = side === BLACK ? 0 : SIZE - 1;
    cells[from] = 0;
    const path = [from];
    const taken: number[] = [];
    const follow = (at: number) => {
      const row = (at / SIZE) | 0;
      const col = at % SIZE;
      let more = false;
      for (const [dr, dc] of DIRS) {
        if (!king && dr !== fwd) continue;
        let r = row + dr;
        let c = col + dc;
        while (king && r >= 0 && r < SIZE && c >= 0 && c < SIZE && cells[r * SIZE + c] === 0) {
          r += dr;
          c += dc;
        }
        if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
        const over = r * SIZE + c;
        const ov = cells[over] as number;
        if (ov === 0 || Math.sign(ov) === side || taken.includes(over)) continue;
        r += dr;
        c += dc;
        while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && cells[r * SIZE + c] === 0) {
          const land = r * SIZE + c;
          more = true;
          path.push(land);
          taken.push(over);
          if (!king && r === crown) caps.push({ path: [...path], captures: [...taken] });
          else follow(land);
          path.pop();
          taken.pop();
          if (!king) break;
          r += dr;
          c += dc;
        }
      }
      if (!more && taken.length) caps.push({ path: [...path], captures: [...taken] });
    };
    follow(from);
    const row = (from / SIZE) | 0;
    const col = from % SIZE;
    for (const [dr, dc] of DIRS) {
      if (!king && dr !== fwd) continue;
      let r = row + dr;
      let c = col + dc;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && cells[r * SIZE + c] === 0) {
        steps.push({ path: [from, r * SIZE + c], captures: [] });
        if (!king) break;
        r += dr;
        c += dc;
      }
    }
    cells[from] = v;
  }
  return caps.length ? [...caps, ...steps] : steps;
}

/** Plays `m` in place; the returned function takes it back. */
function make(cells: Cells, m: Move) {
  const from = m.path[0] as number;
  const to = m.path[m.path.length - 1] as number;
  const v = cells[from] as number;
  const gone = m.captures.map((sq) => cells[sq] as number);
  for (const sq of m.captures) cells[sq] = 0;
  cells[from] = 0;
  const crown = v > 0 ? 0 : SIZE - 1;
  cells[to] = Math.abs(v) === 1 && ((to / SIZE) | 0) === crown ? v * 2 : v;
  return () => {
    cells[to] = 0;
    cells[from] = v;
    m.captures.forEach((sq, i) => {
      cells[sq] = gone[i] as number;
    });
  };
}

/** The board from `side`'s point of view (+1 Black, -1 White). */
function score(cells: Cells, side: number): number {
  let total = 0;
  for (let sq = 0; sq < 64; sq++) {
    const v = cells[sq] as number;
    if (v === 0) continue;
    const row = (sq / SIZE) | 0;
    const col = sq % SIZE;
    let value: number;
    if (Math.abs(v) === 2) {
      value = KING - Math.abs(col - 3.5) * 3 - Math.abs(row - 3.5) * 3;
    } else {
      const togo = v > 0 ? row : SIZE - 1 - row;
      value = MAN + (SIZE - 1 - togo) * 4;
      if (togo === SIZE - 1) value += 6;
      if (col === 0 || col === SIZE - 1) value -= 3;
    }
    total += Math.sign(v) === side ? value : -value;
  }
  return total;
}

/** The board from `side`'s point of view. */
export const evaluate = (board: string, side: Side) => score(toCells(board), side === 'b' ? 1 : -1);

class OutOfNodes extends Error {}

/** Bigger captures first, so alpha-beta cuts early. */
const ordered = (moves: Move[]) => moves.sort((a, b) => b.captures.length - a.captures.length);

/** The computer's move for `side`, or `null` if it has none. */
export function botMove(board: string, side: Side, rng: Rng, level: BotLevel): Move | null {
  const cells = toCells(board);
  const me = side === 'b' ? 1 : -1;
  const moves = ordered(generate(cells, me));
  if (moves.length <= 1) return moves[0] ?? null;
  const { depth: deepest, nodes: budget, noise } = LEVELS[level];
  let nodes = 0;

  const search = (s: number, depth: number, alpha: number, beta: number): number => {
    if (++nodes > budget) throw new OutOfNodes();
    let list = generate(cells, s);
    if (!list.length) return -WIN - depth;
    let best = -Infinity;
    if (depth <= 0) {
      best = score(cells, s);
      if (depth < -6 || best >= beta) return best;
      alpha = Math.max(alpha, best);
      list = list.filter((m) => m.captures.length > 0);
    }
    for (const m of ordered(list)) {
      const undo = make(cells, m);
      const value = -search(-s, depth - 1, -beta, -alpha);
      undo();
      if (value > best) best = value;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  };

  let chosen = moves[0] as Move;
  const jitter = new Map(moves.map((m) => [m, rng() * noise]));
  for (let depth = 1; depth <= deepest; depth++) {
    let best: Move | null = null;
    let bestScore = -Infinity;
    try {
      for (const move of moves) {
        const floor = bestScore - noise;
        const undo = make(cells, move);
        let value = -search(-me, depth - 1, -Infinity, -floor);
        undo();
        if (Math.abs(value) < WIN / 2) value += jitter.get(move) as number;
        if (value > bestScore) {
          bestScore = value;
          best = move;
        }
      }
    } catch (error) {
      if (error instanceof OutOfNodes) break;
      throw error;
    }
    if (best) chosen = best;
    moves.splice(moves.indexOf(chosen), 1);
    moves.unshift(chosen);
    if (bestScore > WIN / 2) break;
  }
  return chosen;
}
