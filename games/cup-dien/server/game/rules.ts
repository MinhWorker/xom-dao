import { allLit, flow, wiresOf } from './circuit.js';
import { SIDES, wrap } from './hex.js';
import { LEVELS } from './levels.js';
import {
  type Box,
  CLEAN,
  type Event,
  type Input,
  type Level,
  LIT,
  NEAT,
  type State,
} from './model.js';

/** Levels open beyond the solved ones, so that one hard level holds nobody up. */
export const AHEAD = 3;

export const levelAt = (n: number) => LEVELS[n] as Level;
export const solvedCount = (state: State) => state.bulbs.filter((b) => b & LIT).length;
export const isOpen = (state: State, n: number) =>
  n < LEVELS.length && (n < solvedCount(state) + AHEAD || (state.bulbs[n] ?? 0) > 0);
export const bulbCount = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const allBulbs = (state: State) => state.bulbs.reduce((n, bits) => n + bulbCount(bits), 0);

export function newRun(): State {
  const state: State = {
    bulbs: LEVELS.map(() => 0),
    level: 0,
    turns: [],
    moves: 0,
    trips: 0,
    shorted: false,
    hinted: false,
    solved: false,
  };
  begin(state, 0);
  return state;
}

function begin(state: State, level: number) {
  state.level = level;
  state.turns = levelAt(level).cells.map(() => 0);
  state.moves = 0;
  state.trips = 0;
  state.shorted = false;
  state.hinted = false;
  state.solved = false;
}

/** Turns a box, and the one geared to it the other way. */
function turn(state: State, cell: number, by: number) {
  const box = levelAt(state.level).cells[cell] as Box;
  const boxes = [{ cell, by }];
  if (box.gear >= 0) boxes.push({ cell: box.gear, by: -by });
  for (const it of boxes) state.turns[it.cell] = wrap((state.turns[it.cell] ?? 0) + it.by);
  return boxes;
}

/** What a turn has done: a short circuit, or every house lit. */
function settle(state: State, counts: boolean, emit: (event: Event) => void) {
  const level = levelAt(state.level);
  const now = flow(level, state.turns);
  const shorted = now.faults.length > 0;
  if (shorted && !state.shorted) {
    if (counts) state.trips++;
    emit({ kind: 'trip' });
  }
  state.shorted = shorted;
  if (!allLit(level, now)) return;
  state.solved = true;
  const earned = state.hinted
    ? LIT
    : LIT | (state.trips === 0 ? CLEAN : 0) | (state.moves <= level.par ? NEAT : 0);
  const had = state.bulbs[state.level] ?? 0;
  state.bulbs[state.level] = had | earned;
  emit({ kind: 'solved', earned, fresh: earned & ~had });
}

const same = (box: Box, a: number, b: number) =>
  wiresOf(box, a).every((mask, i) => mask === wiresOf(box, b)[i]);

/** The box to put right next: the first from the source that the answer has another way. */
export function nextHint(state: State): { cell: number; by: number } | null {
  const level = levelAt(state.level);
  const goal = level.cells.map((cell) => (cell.kind === 'box' ? cell.goal : 0));
  const answer = flow(level, goal);
  const far = (i: number) => Math.min(99, ...(answer.live[i] ?? []).map((live) => live?.far ?? 99));
  let best: { cell: number; by: number } | null = null;
  level.cells.forEach((cell, i) => {
    if (cell.kind !== 'box' || cell.bolted) return;
    const at = state.turns[i] ?? 0;
    if (same(cell, at, cell.goal)) return;
    if (!best || far(i) < far(best.cell)) best = { cell: i, by: wrap(cell.goal - at) };
  });
  return best;
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) {
    if (input.act === 'open' || input.act === 'reset') {
      const level = input.act === 'open' ? input.level : state.level;
      if (!isOpen(state, level)) continue;
      begin(state, level);
      emit({ kind: 'open' });
      continue;
    }
    if (state.solved) continue;
    if (input.act === 'hint') {
      const hint = nextHint(state);
      if (!hint) continue;
      state.hinted = true;
      const by = hint.by > SIDES / 2 ? hint.by - SIDES : hint.by;
      emit({ kind: 'turn', boxes: turn(state, hint.cell, by), hint: true });
      settle(state, false, emit);
      continue;
    }
    const cell = levelAt(state.level).cells[input.cell];
    if (cell?.kind !== 'box') continue;
    if (cell.bolted) {
      emit({ kind: 'bolted', cell: input.cell });
      continue;
    }
    state.moves++;
    emit({ kind: 'turn', boxes: turn(state, input.cell, 1), hint: false });
    settle(state, true, emit);
  }
}
