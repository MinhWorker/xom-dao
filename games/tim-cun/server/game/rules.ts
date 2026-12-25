import { type Level, readLevel } from './levels.js';
import { ALL, type Event, type Input, MOST_BONES, MOST_MOVES, OPEN, type State } from './model.js';
import { allFound, type Dir, move, walkTo, type Yard, yardOf } from './yard.js';

const read = new Map<number, Level>();

/** A level by its position in `ALL`. */
export function levelAt(index: number): Level {
  let level = read.get(index);
  if (!level) {
    level = readLevel((ALL[index] ?? (ALL[0] as (typeof ALL)[number])).written);
    read.set(index, level);
  }
  return level;
}

export const newRun = (): State => ({
  level: 0,
  yard: yardOf(levelAt(0)),
  moves: '',
  hints: 0,
  bones: ALL.map(() => 0),
  done: false,
});

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(bones: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (bones[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!bones[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(bones: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !bones[i]);
  return left.find((i) => i > level && isOpen(bones, i)) ?? left[0] ?? -1;
}

/** The most pushes that still give two bones. */
export const slack = (par: number) => par + Math.max(2, Math.ceil(par / 2));

/** The bones for `pushes` pushes: each hint takes one, but the last is always kept. */
export function bonesFor(par: number, pushes: number, hints: number): number {
  const neat = pushes <= par ? MOST_BONES : pushes <= slack(par) ? 2 : 1;
  return Math.max(1, neat - hints);
}

export const total = (bones: readonly number[]) => bones.reduce((sum, n) => sum + n, 0);

export const pushesIn = (moves: string) => moves.replace(/[a-z]/g, '').length;

/** Where everything is after these steps from the start of a level. */
export function after(level: Level, moves: string): Yard {
  let yard = yardOf(level);
  for (const dir of moves.toUpperCase()) yard = move(level, yard, dir as Dir).yard;
  return yard;
}

function begin(state: State, index: number) {
  state.level = index;
  state.yard = yardOf(levelAt(index));
  state.moves = '';
  state.hints = 0;
  state.done = false;
}

function go(state: State, dir: Dir, emit: (event: Event) => void) {
  if (state.done || state.moves.length >= MOST_MOVES) return;
  const level = levelAt(state.level);
  const step = move(level, state.yard, dir);
  if (step.moved) {
    state.yard = step.yard;
    state.moves += step.push ? dir : dir.toLowerCase();
  }
  emit({ kind: 'step', dir, step });
  if (!step.moved || !allFound(level, state.yard)) return;
  const bones = bonesFor(level.par, pushesIn(state.moves), state.hints);
  const before = state.bones[state.level] ?? 0;
  state.bones[state.level] = Math.max(before, bones);
  state.done = true;
  emit({ kind: 'done', bones, before });
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  const level = levelAt(state.level);
  switch (input.act) {
    case 'open':
      if (!isOpen(state.bones, input.level)) return;
      begin(state, input.level);
      emit({ kind: 'open' });
      return;
    case 'again': {
      if (!state.moves) return;
      // Hints seen stay seen, unless the level is over.
      const hints = state.done ? 0 : state.hints;
      begin(state, state.level);
      state.hints = hints;
      emit({ kind: 'again' });
      return;
    }
    case 'undo':
      if (state.done || !state.moves) return;
      state.moves = state.moves.replace(/[A-Z]?[a-z]*$/, '');
      state.yard = after(level, state.moves);
      emit({ kind: 'undo' });
      return;
    case 'hint':
      if (state.done) return;
      state.hints = Math.min(9, state.hints + 1);
      emit({ kind: 'hint' });
      return;
    case 'step':
      go(state, input.dir, emit);
      return;
    case 'walk':
      if (state.done) return;
      for (const dir of walkTo(level, state.yard, input.to) ?? []) go(state, dir, emit);
  }
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
