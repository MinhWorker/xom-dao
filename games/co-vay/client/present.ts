/** What the board shows about a position besides its stones. Pure. */
import { count, group, hash, neighbours, other, play, territory } from '../server/game/board.js';
import { BLACK, type Cell, EMPTY, type State, type Stone, WHITE } from '../server/game/model.js';

export const stoneOf = (state: Pick<State, 'players'>, id: string): Stone | null =>
  state.players[0] === id ? BLACK : state.players[1] === id ? WHITE : null;

/** What a move did to the board: the stone it put down and those it took. */
export function changes(before: readonly Cell[], after: readonly Cell[]) {
  let placed: number | null = null;
  const taken: number[] = [];
  after.forEach((cell, i) => {
    if (cell !== EMPTY && before[i] === EMPTY) placed = i;
    if (cell === EMPTY && before[i] !== EMPTY) taken.push(i);
  });
  return { placed: placed as number | null, taken };
}

/** The state after the player to move puts a stone on `i`, or why it may not go there. */
export function tryPlay(state: State, i: number): State | { error: string } {
  const stone = stoneOf(state, state.turn) as Stone;
  const result = play(state.board, state.size, i, stone);
  if ('error' in result)
    return {
      error: result.error === 'occupied' ? 'Điểm này đã có quân' : 'Không được đặt vào chỗ hết khí',
    };
  const key = hash(result.board);
  if (state.seen.includes(key)) return { error: 'Nước này lặp lại thế cờ cũ' };
  const taken = result.captured.length;
  return {
    ...state,
    board: result.board,
    turn: state.players[0] === state.turn ? state.players[1] : state.players[0],
    last: { x: i % state.size, y: Math.floor(i / state.size), stone, captured: taken },
    passes: 0,
    captures: { ...state.captures, [state.turn]: (state.captures[state.turn] ?? 0) + taken },
    moves: state.moves + 1,
    seen: [...state.seen, key],
  };
}

/** The point that may not be taken back at once, after a stone was taken there. */
export function koPoint(state: State): number | null {
  const { last, board, size } = state;
  if (state.phase !== 'play' || !last || !('x' in last) || last.captured !== 1) return null;
  for (const i of neighbours(size, last.y * size + last.x)) {
    if (board[i] !== EMPTY) continue;
    const back = play(board, size, i, other(last.stone));
    if ('board' in back && back.captured.length === 1 && state.seen.includes(hash(back.board)))
      return i;
  }
  return null;
}

/** The stones the last move left with one liberty. */
export function threatened(state: State): number[] {
  const { last, board, size } = state;
  if (!last || !('x' in last)) return [];
  const out = new Set<number>();
  for (const i of neighbours(size, last.y * size + last.x)) {
    if (board[i] !== other(last.stone) || out.has(i)) continue;
    const { stones, liberties } = group(board, size, i);
    if (liberties.size === 1) for (const s of stones) out.add(s);
  }
  return [...out];
}

/** Whose each surrounded point is, while counting and after. */
export function owners(state: State): Map<number, Stone> {
  const out = new Map<number, Stone>();
  if (state.phase === 'play' || (state.phase === 'over' && state.ending !== 'count')) return out;
  const { live, owner } = territory(state.board, state.size, new Set(state.dead));
  live.forEach((cell, i) => {
    if (cell === EMPTY && owner[i] !== EMPTY) out.set(i, owner[i] as Stone);
  });
  return out;
}

/** How many stones lie in the lid of the side that plays `stone`: those it took and, once counted, the
 * other side's dead. */
export function inLid(state: State, stone: Stone): number {
  const taken = state.captures[state.players[stone === BLACK ? 0 : 1]] ?? 0;
  if (state.phase !== 'over' || state.ending !== 'count') return taken;
  return taken + state.dead.filter((i) => state.board[i] === other(stone)).length;
}

/** The final count goes over the board from its far left corner: when it reaches each point. */
const SWEEP_STEP = 62;
export const sweepAt = (size: number, i: number) =>
  ((i % size) + Math.floor(i / size)) * SWEEP_STEP;
export const sweepMs = (size: number) => (size - 1) * 2 * SWEEP_STEP;
/** White's points for moving second are added this long after the sweep. */
export const KOMI_MS = 380;

/** Each side's points `ms` into the final count. */
export function countedBy(state: State, ms: number): { black: number; white: number } {
  const whole = count(state.board, state.size, new Set(state.dead));
  if (ms >= sweepMs(state.size) + KOMI_MS) return whole;
  const dead = new Set(state.dead);
  const land = owners(state);
  let [black, white] = [0, 0];
  state.board.forEach((cell, i) => {
    if (sweepAt(state.size, i) > ms) return;
    const side = cell !== EMPTY && !dead.has(i) ? cell : land.get(i);
    if (side === BLACK) black++;
    else if (side === WHITE) white++;
  });
  return { black, white };
}
