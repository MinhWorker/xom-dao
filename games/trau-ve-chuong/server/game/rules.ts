import { type Dir, type Herd, herdOf, penned, swipe } from './herd.js';
import { type Level, readLevel } from './levels.js';
import { ALL, type Event, type Input, MOST_BELLS, MOST_MOVES, OPEN, type State } from './model.js';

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
  herd: herdOf(levelAt(0)),
  moves: '',
  hints: 0,
  bells: ALL.map(() => 0),
  done: false,
});

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(bells: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (bells[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!bells[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(bells: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !bells[i]);
  return left.find((i) => i > level && isOpen(bells, i)) ?? left[0] ?? -1;
}

/** The most swipes that still give two bells. */
export const slack = (par: number) => par + Math.max(2, Math.ceil(par / 2));

/** The bells for coming home in `moves` swipes: each hint takes one, but the last is always kept. */
export function bellsFor(par: number, moves: number, hints: number): number {
  const neat = moves <= par ? MOST_BELLS : moves <= slack(par) ? 2 : 1;
  return Math.max(1, neat - hints);
}

export const total = (bells: readonly number[]) => bells.reduce((sum, n) => sum + n, 0);

/** Where everything is after these swipes from the start of a level. */
export function after(level: Level, moves: string): Herd {
  let herd = herdOf(level);
  for (const dir of moves) herd = swipe(level, herd, dir as Dir).herd;
  return herd;
}

function begin(state: State, index: number) {
  state.level = index;
  state.herd = herdOf(levelAt(index));
  state.moves = '';
  state.hints = 0;
  state.done = false;
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  const level = levelAt(state.level);
  switch (input.act) {
    case 'open':
      if (!isOpen(state.bells, input.level)) return;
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
      state.moves = state.moves.slice(0, -1);
      state.herd = after(level, state.moves);
      emit({ kind: 'undo' });
      return;
    case 'hint':
      if (state.done) return;
      state.hints = Math.min(9, state.hints + 1);
      emit({ kind: 'hint' });
      return;
    case 'swipe': {
      if (state.done || state.moves.length >= MOST_MOVES) return;
      const made = swipe(level, state.herd, input.dir);
      if (made.moved) {
        state.herd = made.herd;
        state.moves += input.dir;
      }
      emit({ kind: 'swipe', dir: input.dir, swipe: made });
      if (!made.moved || !penned(level, state.herd)) return;
      const bells = bellsFor(level.par, state.moves.length, state.hints);
      const before = state.bells[state.level] ?? 0;
      state.bells[state.level] = Math.max(before, bells);
      state.done = true;
      emit({ kind: 'done', bells, before });
    }
  }
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
