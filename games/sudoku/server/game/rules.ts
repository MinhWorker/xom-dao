import { bit, CELLS, candidates, clashes, PEERS, readGrid, UNITS, unitsOf } from './board.js';
import { reason, solve } from './logic.js';
import {
  ALL,
  type Before,
  DRAFTS,
  type Event,
  GRADES,
  type Input,
  MOST_STARS,
  type Sheet,
  type State,
  UNDOS,
} from './model.js';

export interface Level {
  given: readonly number[];
  answer: readonly number[];
}

const read = new Map<number, Level>();

/** A level by its place in `ALL`. */
export function levelAt(index: number): Level {
  let level = read.get(index);
  if (!level) {
    const given = readGrid((ALL[index] ?? (ALL[0] as (typeof ALL)[number])).written);
    level = { given, answer: solve(given)?.grid ?? given };
    read.set(index, level);
  }
  return level;
}

const blank = (): Sheet => ({
  marks: Array(CELLS).fill(0),
  notes: Array(CELLS).fill(0),
  hinted: [],
  hints: 0,
  ticks: 0,
});

export function newRun(): State {
  return {
    ...blank(),
    level: 0,
    done: false,
    undo: [],
    stars: ALL.map(() => 0),
    best: ALL.map(() => 0),
    drafts: [],
  };
}

/** All digits on the grid, given and written. */
export function gridOf(state: Pick<State, 'level' | 'marks'>): number[] {
  const { given } = levelAt(state.level);
  return state.marks.map((mark, cell) => given[cell] || mark);
}

export const starsFor = (hints: number) => Math.max(1, MOST_STARS - hints);

/** The score: every star by what its grade makes it worth. */
export const total = (stars: readonly number[]) =>
  stars.reduce((sum, n, i) => sum + n * (GRADES[ALL[i]?.grade ?? 0]?.worth ?? 1), 0);

/** The level to go on with: the next unsolved one of its grade or after it, else the first of all; -1 when none is left. */
export function nextOf(stars: readonly number[], level: number): number {
  const left = ALL.flatMap((_, i) => (stars[i] ? [] : [i]));
  const grade = ALL[level]?.grade;
  return (
    left.find((i) => i > level && ALL[i]?.grade === grade) ??
    left.find((i) => ALL[i]?.grade === grade) ??
    left.find((i) => i > level) ??
    left[0] ??
    -1
  );
}

/** Whether the player may change a cell. */
export const isFree = (state: State, cell: number) =>
  !state.done && !levelAt(state.level).given[cell] && !state.hinted.includes(cell);

/** Changes cells as one step that can be taken back. */
function change(state: State, cells: Before[]) {
  const before = cells.map(
    ([cell]): Before => [cell, state.marks[cell] ?? 0, state.notes[cell] ?? 0],
  );
  for (const [cell, mark, notes] of cells) {
    state.marks[cell] = mark;
    state.notes[cell] = notes;
  }
  state.undo.push(before);
  if (state.undo.length > UNDOS) state.undo.shift();
}

/** A digit goes in, and out of the notes of all cells it rules it out for. */
function written(state: State, cell: number, digit: number): Before[] {
  const peers = (PEERS[cell] ?? []).filter((p) => (state.notes[p] ?? 0) & bit(digit));
  return [
    [cell, digit, 0],
    ...peers.map((p): Before => [p, state.marks[p] ?? 0, (state.notes[p] ?? 0) & ~bit(digit)]),
  ];
}

/** The units of a cell that hold all nine digits. */
function fullOf(state: State, cell: number): number[] {
  const grid = gridOf(state);
  return unitsOf(cell).filter(
    (u) =>
      new Set(UNITS[u]?.map((c) => grid[c] || -c)).size === 9 && UNITS[u]?.every((c) => grid[c]),
  );
}

function sheetOf({ marks, notes, hinted, hints, ticks }: Sheet): Sheet {
  return { marks, notes, hinted, hints, ticks };
}

/** Puts a level on the table, as it was left if it was left unfinished. */
function open(state: State, level: number) {
  if (!state.done && (state.hints || [...state.marks, ...state.notes].some(Boolean)))
    state.drafts = [
      ...state.drafts.filter(([other]) => other !== state.level),
      [state.level, sheetOf(state)] as State['drafts'][number],
    ].slice(-DRAFTS);
  const draft = state.drafts.find(([other]) => other === level);
  state.drafts = state.drafts.filter((it) => it !== draft);
  Object.assign(state, draft?.[1] ?? blank());
  state.level = level;
  state.undo = [];
  state.done = false;
}

function hint(state: State, emit: (event: Event) => void) {
  const { answer } = levelAt(state.level);
  const wrong = state.marks.findIndex((mark, cell) => mark && mark !== answer[cell]);
  state.hints++;
  state.undo = [];
  if (wrong >= 0) {
    const digit = state.marks[wrong] ?? 0;
    state.marks[wrong] = 0;
    emit({ kind: 'wrong', cell: wrong, digit });
    return;
  }
  const found = reason(gridOf(state));
  if (!found) return;
  for (const [cell, mark, notes] of written(state, found.cell, found.digit)) {
    state.marks[cell] = mark;
    state.notes[cell] = notes;
  }
  state.hinted.push(found.cell);
  const { cell, digit, unit } = found;
  emit({ kind: 'hint', cell, digit, unit, full: fullOf(state, cell) });
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  if (input.act === 'open') {
    if (input.level >= ALL.length) return;
    if (input.level !== state.level || state.done) open(state, input.level);
    emit({ kind: 'open' });
    return;
  }
  if (input.act === 'restart') {
    Object.assign(state, blank(), { undo: [], done: false });
    emit({ kind: 'open' });
    return;
  }
  if (state.done) return;
  switch (input.act) {
    case 'write': {
      const { cell, digit } = input;
      if (!isFree(state, cell)) return;
      if (state.marks[cell] === digit) {
        change(state, [[cell, 0, 0]]);
        emit({ kind: 'erase' });
        return;
      }
      change(state, written(state, cell, digit));
      emit({ kind: 'write', cell, digit, full: fullOf(state, cell) });
      break;
    }
    case 'note': {
      const { cell, digit } = input;
      if (!isFree(state, cell) || state.marks[cell]) return;
      change(state, [[cell, 0, (state.notes[cell] ?? 0) ^ bit(digit)]]);
      emit({ kind: 'note' });
      return;
    }
    case 'erase': {
      const { cell } = input;
      if (!isFree(state, cell) || !(state.marks[cell] || state.notes[cell])) return;
      change(state, [[cell, 0, 0]]);
      emit({ kind: 'erase' });
      return;
    }
    case 'pencil': {
      const options = candidates(gridOf(state));
      const cells = options.flatMap((set, cell): Before[] =>
        set && set !== state.notes[cell] ? [[cell, 0, set]] : [],
      );
      if (!cells.length) return;
      change(state, cells);
      emit({ kind: 'pencil' });
      return;
    }
    case 'undo': {
      const before = state.undo.pop();
      if (!before) return;
      for (const [cell, mark, notes] of before) {
        state.marks[cell] = mark;
        state.notes[cell] = notes;
      }
      emit({ kind: 'undo' });
      return;
    }
    case 'hint':
      hint(state, emit);
      break;
  }
  const grid = gridOf(state);
  if (grid.some((digit) => !digit) || clashes(grid).size) return;
  const { level, ticks } = state;
  const stars = starsFor(state.hints);
  const before = state.stars[level] ?? 0;
  const best = state.best[level] ?? 0;
  state.stars[level] = Math.max(before, stars);
  state.best[level] = best ? Math.min(best, ticks) : ticks;
  state.done = true;
  state.undo = [];
  emit({ kind: 'done', stars, before, best });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
  if (!state.done) state.ticks++;
}
