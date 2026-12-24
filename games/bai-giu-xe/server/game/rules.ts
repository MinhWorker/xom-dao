import { type Level, readLevel } from './levels.js';
import { type Dir, drive, emptied, type Lot, type Move, type Parked, parkedAt } from './lot.js';
import { ALL, type Event, GOALS, type Input, MOST_MOVES, OPEN, type State } from './model.js';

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
  parked: parkedAt(levelAt(0)),
  moves: '',
  chain: 0,
  hinted: false,
  helmets: ALL.map(() => 0),
  done: false,
});

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(helmets: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (helmets[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!helmets[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(helmets: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !helmets[i]);
  return left.find((i) => i > level && isOpen(helmets, i)) ?? left[0] ?? -1;
}

/** How many helmets some goals are. */
export const count = (goals: number) => (goals & 1) + ((goals >> 1) & 1) + ((goals >> 2) & 1);
export const total = (helmets: readonly number[]) => helmets.reduce((n, g) => n + count(g), 0);

/** The goals an emptied lot reaches. */
export const goalsFor = (
  level: Pick<Level, 'par' | 'chain'>,
  moves: number,
  chain: number,
  hinted: boolean,
) =>
  GOALS.empty |
  (!hinted && moves <= level.par ? GOALS.moves : 0) |
  (!hinted && chain >= level.chain ? GOALS.chain : 0);

const letter = (move: Move) => String.fromCharCode(97 + move.vehicle) + move.dir;

/** How a lot stands after `moves`, and the longest chain they made. */
export function after(lot: Lot, moves: string): { parked: Parked; chain: number } {
  let parked = parkedAt(lot);
  let chain = 0;
  for (let i = 0; i < moves.length; i += 2) {
    const move = { vehicle: moves.charCodeAt(i) - 97, dir: moves[i + 1] as Dir };
    const made = drive(lot, parked, move);
    if (typeof made === 'string') continue;
    parked = made.now;
    chain = Math.max(chain, made.handed.length);
  }
  return { parked, chain };
}

export const movesOf = (state: Pick<State, 'moves'>) => state.moves.length / 2;

function begin(state: State, level: number, moves = '') {
  state.level = level;
  state.moves = moves;
  Object.assign(state, after(levelAt(level), moves));
  state.done = false;
}

function act(state: State, input: Input, emit: (event: Event) => void) {
  const level = levelAt(state.level);
  switch (input.act) {
    case 'open':
      if (!isOpen(state.helmets, input.level)) return;
      begin(state, input.level);
      state.hinted = false;
      emit({ kind: 'open' });
      return;
    case 'again':
      if (!state.moves) return;
      begin(state, state.level);
      state.hinted = false;
      emit({ kind: 'again' });
      return;
    case 'undo':
      if (state.done || !state.moves) return;
      begin(state, state.level, state.moves.slice(0, -2));
      emit({ kind: 'undo' });
      return;
    case 'hint':
      if (state.done) return;
      state.hinted = true;
      emit({ kind: 'hint' });
      return;
    case 'drive': {
      if (state.done || movesOf(state) >= MOST_MOVES) return;
      const move = { vehicle: input.vehicle, dir: input.dir };
      const made = drive(level, state.parked, move);
      if (typeof made === 'string') {
        if (level.vehicles[move.vehicle]) emit({ kind: 'no', move, why: made });
        return;
      }
      state.parked = made.now;
      state.moves += letter(move);
      state.chain = Math.max(state.chain, made.handed.length);
      emit({ kind: 'drive', drive: made });
      if (!emptied(level, state.parked)) return;
      const got = goalsFor(level, movesOf(state), state.chain, state.hinted);
      const before = state.helmets[state.level] ?? 0;
      state.helmets[state.level] = before | got;
      state.done = true;
      emit({ kind: 'done', got, before });
    }
  }
}

export function step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
  for (const input of inputs) act(state, input, emit);
}
