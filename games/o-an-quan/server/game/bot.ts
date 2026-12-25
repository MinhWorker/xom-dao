/**
 * The computer: an alpha-beta search over points taken. It deepens until its level's depth or
 * budget of positions, so the work is counted, never timed. Weaker levels blur their choice.
 */
import type { Rng } from '@xomdao/sdk';
import { type Board, type BotLevel, type Dir, QUAN_WORTH, ROW, STONES } from './model.js';
import { cleared, deal, leftOn, sow } from './rules.js';

const LEVELS: Record<BotLevel, { depth: number; nodes: number; noise: number }> = {
  easy: { depth: 1, nodes: 100, noise: 9 },
  normal: { depth: 2, nodes: 1_000, noise: 2.5 },
  hard: { depth: 12, nodes: 14_000, noise: 0.2 },
};

const WIN = 1_000;
/** What a stone on one's own row is worth beside one already taken. */
const ON_ROW = 0.15;

export interface Choice {
  square: number;
  dir: Dir;
}

interface Reached extends Choice {
  board: Board;
  /** Points ahead for the side to move at the root of this step, after the move. */
  lead: number;
  over: boolean;
}

const other = (side: 0 | 1) => (side ? 0 : 1);

/** Every move of `side`, best captures first; `lead` is how far `side` is ahead. */
function reach(board: Board, side: 0 | 1, lead: number, young: boolean): Reached[] {
  const out: Reached[] = [];
  for (let i = 0; i < ROW; i++) {
    const square = side * 6 + i;
    if (!board.dan[square]) continue;
    for (const dir of [1, -1] as const) {
      const { board: next, gain } = sow(board, square, dir, young);
      const over = cleared(next);
      let ahead = lead + gain.dan + gain.quan * QUAN_WORTH;
      if (over) ahead += leftOn(next, side) - leftOn(next, other(side));
      else if (deal(next, other(side))) ahead += STONES;
      out.push({ square, dir, board: next, lead: ahead, over });
    }
  }
  return out.sort((a, b) => b.lead - a.lead);
}

/** Picks a move for `side`, which is `lead` points ahead; null when it has no stones to sow. */
export function botMove(
  board: Board,
  side: 0 | 1,
  lead: number,
  young: boolean,
  rng: Rng,
  level: BotLevel,
): Choice | null {
  const { depth: deepest, nodes, noise } = LEVELS[level];
  let left = nodes;

  const search = (
    at: Board,
    who: 0 | 1,
    ahead: number,
    depth: number,
    alpha: number,
    beta: number,
  ): number => {
    if (depth === 0) return ahead + ON_ROW * (leftOn(at, who) - leftOn(at, other(who)));
    let best = -Infinity;
    let floor = alpha;
    for (const move of reach(at, who, ahead, young)) {
      if (left-- <= 0) return 0;
      best = Math.max(best, worth(move, who, depth, floor, beta));
      floor = Math.max(floor, best);
      if (floor >= beta) break;
    }
    return best;
  };
  const worth = (move: Reached, who: 0 | 1, depth: number, alpha: number, beta: number) =>
    move.over
      ? move.lead + Math.sign(move.lead) * WIN
      : -search(move.board, other(who), -move.lead, depth - 1, -beta, -alpha);

  let moves = reach(board, side, lead, young);
  const blur = new Map(moves.map((move) => [move, (rng() - 0.5) * 2 * noise]));
  for (let depth = 1; depth <= deepest; depth++) {
    const scored: { move: Reached; value: number }[] = [];
    let best = -Infinity;
    for (const move of moves) {
      const extra = blur.get(move) as number;
      const value = worth(move, side, depth, best - extra, Infinity) + extra;
      if (left <= 0) break;
      scored.push({ move, value });
      best = Math.max(best, value);
    }
    if (left <= 0) break;
    moves = scored.sort((a, b) => b.value - a.value).map(({ move }) => move);
  }
  const [pick] = moves;
  return pick ? { square: pick.square, dir: pick.dir } : null;
}
