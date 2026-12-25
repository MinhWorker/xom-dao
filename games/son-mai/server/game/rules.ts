import { random, randomInt } from '@xomdao/solo';
import {
  type Board,
  CELLS,
  type Dir,
  type Event,
  FIRST_UNDOS,
  type Input,
  MAX_UNDOS,
  SIDE,
  type Slide,
  type State,
  type Swipe,
  UNDO_FROM,
} from './model.js';

const DIRS: readonly Dir[] = ['U', 'R', 'D', 'L'];

/** The `at`th cell of a line, counted from the edge that a swipe goes to. */
function cellOf(dir: Dir, line: number, at: number): number {
  switch (dir) {
    case 'L':
      return line * SIDE + at;
    case 'R':
      return line * SIDE + (SIDE - 1 - at);
    case 'U':
      return at * SIDE + line;
    case 'D':
      return (SIDE - 1 - at) * SIDE + line;
  }
}

/** The board after a swipe, before the new tile. A tile made by it does not merge again. */
export function swipe(board: Board, dir: Dir): Swipe {
  const next: Board = new Array(CELLS).fill(0);
  const slides: Slide[] = [];
  const merged: number[] = [];
  let gained = 0;
  for (let line = 0; line < SIDE; line++) {
    let free = 0;
    let open = false;
    for (let at = 0; at < SIDE; at++) {
      const from = cellOf(dir, line, at);
      const tile = board[from] ?? 0;
      if (!tile) continue;
      const last = cellOf(dir, line, Math.max(0, free - 1));
      if (open && next[last] === tile) {
        next[last] = tile + 1;
        gained += 1 << (tile + 1);
        merged.push(last);
        slides.push({ from, to: last, tile });
        open = false;
        continue;
      }
      const to = cellOf(dir, line, free++);
      next[to] = tile;
      slides.push({ from, to, tile });
      open = true;
    }
  }
  const moved = slides.some(({ from, to }) => from !== to);
  return { board: next, slides, merged, gained, moved };
}

export const stuck = (board: Board): boolean => DIRS.every((dir) => !swipe(board, dir).moved);

/** Puts a 2, or one time in ten a 4, on an empty cell; returns the cell. */
function addTile(state: State): number {
  const empty = state.board.flatMap((tile, cell) => (tile ? [] : [cell]));
  const cell = empty[randomInt(state, empty.length)] ?? 0;
  state.board[cell] = random(state) < 0.9 ? 1 : 2;
  return cell;
}

export function newRun(seed: number): State {
  const state: State = {
    rng: seed,
    board: new Array(CELLS).fill(0),
    score: 0,
    past: [],
    undos: FIRST_UNDOS,
    top: 0,
    moves: 0,
    over: false,
  };
  addTile(state);
  addTile(state);
  state.top = Math.max(...state.board);
  return state;
}

function move(state: State, dir: Dir, emit: (event: Event) => void) {
  const { board, slides, merged, gained, moved } = swipe(state.board, dir);
  if (!moved) {
    emit({ kind: 'blocked', dir });
    return;
  }
  state.past.push({ board: state.board, score: state.score, rng: state.rng });
  if (state.past.length > MAX_UNDOS) state.past.shift();
  state.board = board;
  state.score += gained;
  state.moves++;
  const born = addTile(state);
  const high = Math.max(...board);
  const first = high > state.top;
  if (first) {
    state.top = high;
    if (high >= UNDO_FROM) state.undos = Math.min(MAX_UNDOS, state.undos + 1);
  }
  emit({ kind: 'swipe', dir, slides, merged, gained, born, top: first ? high : null });
  if (!stuck(board)) return;
  if (!state.undos) state.over = true;
  emit({ kind: 'stuck' });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) {
    if (state.over) return;
    if (input.act === 'swipe') move(state, input.dir, emit);
    else if (input.act === 'end') state.over = stuck(state.board);
    else {
      const last = state.undos ? state.past.pop() : undefined;
      if (!last) continue;
      state.board = last.board;
      state.score = last.score;
      state.rng = last.rng;
      state.undos--;
      emit({ kind: 'undo' });
    }
  }
}
