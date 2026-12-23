import { fits, type Level, readLevel, type Spot, solved } from './level.js';
import { ALL, type Event, type Input, MOST_STARS, OPEN, type State } from './model.js';
import { cellsOf } from './shapes.js';

const read = new Map<number, Level>();

/** A level by its place in `ALL`. */
export function levelAt(index: number): Level {
  let level = read.get(index);
  if (!level) {
    level = readLevel((ALL[index] ?? (ALL[0] as (typeof ALL)[number])).written);
    read.set(index, level);
  }
  return level;
}

export function newRun(): State {
  return {
    level: 0,
    spots: levelAt(0).pieces.map(() => null),
    fixed: [],
    stars: ALL.map(() => 0),
    done: false,
  };
}

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(stars: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (stars[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!stars[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(stars: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !stars[i]);
  return left.find((i) => i > level && isOpen(stars, i)) ?? left[0] ?? -1;
}

export const starsFor = (hints: number) => Math.max(1, MOST_STARS - hints);

export const total = (stars: readonly number[]) => stars.reduce((sum, n) => sum + n, 0);

/** The piece a hint lays next: the biggest that is not where the solution has it. */
function hinted(level: Level, state: State): number {
  let best = -1;
  level.pieces.forEach(({ shape, home }, i) => {
    if (state.fixed.includes(i) || lies(level, i, state.spots[i], home)) return;
    const size = cellsOf(shape, 0).length;
    if (best < 0 || size > cellsOf((level.pieces[best] ?? { shape }).shape, 0).length) best = i;
  });
  return best;
}

/** Whether a spot covers the same cells as another. */
function lies(level: Level, piece: number, spot: Spot | null | undefined, other: Spot): boolean {
  const shape = level.pieces[piece]?.shape;
  if (!spot || !shape) return false;
  const cells = (s: Spot) =>
    cellsOf(shape, s[2])
      .map(([x, y]) => `${s[0] + x},${s[1] + y}`)
      .sort()
      .join();
  return cells(spot) === cells(other);
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  const level = levelAt(state.level);
  switch (input.act) {
    case 'open':
      if (!isOpen(state.stars, input.level)) return;
      state.level = input.level;
      state.spots = levelAt(input.level).pieces.map(() => null);
      state.fixed = [];
      state.done = false;
      emit({ kind: 'open' });
      return;
    case 'put': {
      const { piece, spot } = input;
      if (state.done || state.fixed.includes(piece) || !fits(level, state.spots, piece, spot))
        return;
      state.spots[piece] = [...spot];
      emit({ kind: 'put', piece });
      break;
    }
    case 'lift':
      if (state.done || !state.spots[input.piece] || state.fixed.includes(input.piece)) return;
      state.spots[input.piece] = null;
      emit({ kind: 'lift', piece: input.piece });
      return;
    case 'clear':
      if (state.done) return;
      state.spots = state.spots.map((spot, i) => (state.fixed.includes(i) ? spot : null));
      emit({ kind: 'clear' });
      return;
    case 'hint': {
      const piece = state.done ? -1 : hinted(level, state);
      const home = level.pieces[piece]?.home;
      if (!home) return;
      const lifted: number[] = [];
      state.spots[piece] = null;
      for (let i = 0; i < state.spots.length; i++) {
        const spot = state.spots[i];
        if (!spot) continue;
        const only = state.spots.map((s, j) => (i === j ? s : null));
        if (fits(level, only, piece, home)) continue;
        state.spots[i] = null;
        lifted.push(i);
      }
      state.spots[piece] = [...home];
      state.fixed.push(piece);
      emit({ kind: 'hint', piece, lifted });
      break;
    }
  }
  if (!solved(level, state.spots)) return;
  const stars = starsFor(state.fixed.length);
  const before = state.stars[state.level] ?? 0;
  state.stars[state.level] = Math.max(before, stars);
  state.done = true;
  emit({ kind: 'done', level: state.level, stars, before });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
