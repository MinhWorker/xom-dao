import { type Level, readLevel } from './level.js';
import { find, HIDDEN, type Known, SAFE, spread, URCHIN } from './logic.js';
import {
  ALL,
  CLOSED,
  type Event,
  HIT,
  type Hint,
  type Input,
  MARKED,
  MOST_PEARLS,
  OPEN,
  SHOWN,
  type State,
} from './model.js';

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

/** A level's cells as it starts, with all that its open ones open. */
function fresh(level: Level): number[] {
  const cells = level.cells.map((cell) => (cell.open ? SHOWN : CLOSED));
  level.cells.forEach((cell, i) => {
    if (!cell.open) return;
    for (const j of spread(level, (k) => cells[k] === SHOWN, i).flat()) cells[j] = SHOWN;
  });
  return cells;
}

export function newRun(): State {
  return {
    level: 0,
    cells: fresh(levelAt(0)),
    lost: 0,
    hint: null,
    pearls: ALL.map(() => 0),
    done: false,
  };
}

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(pearls: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (pearls[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!pearls[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(pearls: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !pearls[i]);
  return left.find((i) => i > level && isOpen(pearls, i)) ?? left[0] ?? -1;
}

export const pearlsFor = (lost: number) => Math.max(1, MOST_PEARLS - lost);

export const total = (pearls: readonly number[]) => pearls.reduce((sum, n) => sum + n, 0);

/** How many of a creature's urchins are neither marked nor stepped on yet; below 0 with too many marks. */
export const leftOf = (level: Level, cells: readonly number[], i: number) =>
  (level.counts[i] ?? 0) - (level.scopes[i] ?? []).filter((j) => (cells[j] ?? 0) >= MARKED).length;

/** Whether pressing an open cell opens what is left around it. */
export const isReady = (level: Level, cells: readonly number[], i: number) =>
  cells[i] === SHOWN &&
  leftOf(level, cells, i) === 0 &&
  (level.scopes[i] ?? []).some((j) => cells[j] === CLOSED);

/** The next thing to be sure of that the player has not shown to know yet. */
export function hintFor(level: Level, cells: readonly number[]): Hint | null {
  const known: Known[] = cells.map((c) => (c === SHOWN ? SAFE : c === HIT ? URCHIN : HIDDEN));
  for (;;) {
    let found = find(level, known);
    if (!found.length) found = find(level, known, { total: true });
    if (!found.length) return null;
    const news = found
      .map((f) => ({ ...f, cells: f.cells.filter((i) => !f.urchin || cells[i] !== MARKED) }))
      .filter((f) => f.cells.length);
    // What says the most in the fewest words.
    const best = news.sort((a, b) => Number(a.urchin) - Number(b.urchin))[0];
    if (best) return best;
    for (const { cells: urchins } of found) for (const i of urchins) known[i] = URCHIN;
  }
}

const followed = ({ hint, cells }: State) =>
  !hint || hint.cells.every((i) => (hint.urchin ? (cells[i] ?? 0) >= MARKED : cells[i] === SHOWN));

/** Opens cells one after another; the urchins among them count as one mistake. */
function dig(level: Level, state: State, picks: number[], emit: (event: Event) => void) {
  const { cells } = state;
  const hit = picks.filter((i) => level.cells[i]?.kind === null);
  const waves: number[][] = [];
  for (const i of picks) {
    if (hit.includes(i) || cells[i] === SHOWN) continue;
    spread(level, (j) => cells[j] === SHOWN, i).forEach((wave, n) => {
      waves[n] = [...(waves[n] ?? []), ...wave];
      for (const j of wave) cells[j] = SHOWN;
    });
  }
  for (const i of hit) cells[i] = HIT;
  if (hit.length) {
    state.lost++;
    emit({ kind: 'hit', cells: hit });
  }
  if (waves.length) emit({ kind: 'bloom', waves });
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  if (input.act === 'open') {
    if (!isOpen(state.pearls, input.level)) return;
    state.level = input.level;
    state.cells = fresh(levelAt(input.level));
    state.lost = 0;
    state.hint = null;
    state.done = false;
    emit({ kind: 'open' });
    return;
  }
  if (state.done) return;
  const level = levelAt(state.level);
  const { cells } = state;
  switch (input.act) {
    case 'mark': {
      const now = cells[input.cell];
      if (now !== CLOSED && now !== MARKED) return;
      cells[input.cell] = now === CLOSED ? MARKED : CLOSED;
      emit({ kind: 'mark', cell: input.cell, on: now === CLOSED });
      break;
    }
    case 'dig':
      if (cells[input.cell] === CLOSED) dig(level, state, [input.cell], emit);
      else if (isReady(level, cells, input.cell)) {
        const rest = (level.scopes[input.cell] ?? []).filter((i) => cells[i] === CLOSED);
        dig(level, state, rest, emit);
      } else return;
      break;
    case 'hint':
      if (state.hint) return;
      state.hint = hintFor(level, cells);
      if (!state.hint) return;
      state.lost++;
      emit({ kind: 'hint' });
      return;
  }
  if (followed(state)) state.hint = null;
  if (cells.some((c, i) => c !== SHOWN && level.cells[i]?.kind !== null)) return;
  const pearls = pearlsFor(state.lost);
  const before = state.pearls[state.level] ?? 0;
  state.pearls[state.level] = Math.max(before, pearls);
  state.done = true;
  state.hint = null;
  emit({ kind: 'done', level: state.level, pearls, before });
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
