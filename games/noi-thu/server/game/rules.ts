import { randomInt, type Seeded } from '@xomdao/solo';
import { drift } from './current.js';
import { LEVELS, type Level, levelAt } from './levels.js';
import {
  ANIMALS,
  COMBO_COINS,
  type Event,
  HINTS,
  HORN_EVERY,
  type Input,
  LEAD,
  MARK,
  type Mark,
  MIXES,
  MOST_COMBO,
  OPEN,
  PAIR_COINS,
  POLE,
  type Point,
  SECOND_COINS,
  STAR_AT,
  type State,
  SUN,
  TICK_RATE,
  WATER,
  WEED,
} from './model.js';
import { pathOf } from './path.js';

type Emit = (event: Event) => void;

export const sum = (list: readonly number[]) => list.reduce((total, n) => total + n, 0);

function shuffle<T>(rng: Seeded, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [list[i], list[j]] = [list[j] as T, list[i] as T];
  }
  return list;
}

export function newRun(seed: number): State {
  const state: State = {
    rng: seed | 0,
    level: 0,
    phase: 'play',
    cells: [],
    kinds: [],
    marks: [],
    hats: [],
    left: 0,
    lead: 0,
    combo: 0,
    comboLeft: 0,
    purse: 0,
    hints: 0,
    mixes: 0,
    tip: null,
    flow: 0,
    turnIn: 0,
    stars: LEVELS.map(() => 0),
    coins: LEVELS.map(() => 0),
  };
  deal(state, 0);
  return state;
}

/** Lays out a level afresh: the same boats, other animals each time. */
export function deal(state: State, index: number) {
  const level = levelAt(index);
  const cells = [...level.map].map((c): number => (c === '#' ? POLE : c === '~' ? WEED : WATER));
  const places = [...level.map].flatMap((c, i) => (c === 'o' ? [i] : []));
  const animals = shuffle(
    state,
    Array.from({ length: ANIMALS }, (_, i) => i),
  ).slice(0, level.kinds);
  const kinds = shuffle(
    state,
    places.map((_, i) => animals[Math.floor(i / 2) % animals.length] as number),
  );
  places.forEach((cell, tile) => {
    cells[cell] = tile;
  });
  const order = shuffle(
    state,
    places.map((_, tile) => tile),
  );
  const marks: Mark[] = places.map(() => MARK.none);
  const hats = places.map((): 0 | 1 => 0);
  for (const tile of order.slice(0, level.hats)) hats[tile] = 1;
  for (const tile of order.slice(level.hats, level.hats + level.suns)) marks[tile] = MARK.sun;
  Object.assign(state, {
    level: index,
    phase: 'play',
    cells,
    kinds,
    marks,
    hats,
    left: level.seconds * TICK_RATE,
    lead: LEAD,
    combo: 0,
    comboLeft: 0,
    purse: 0,
    hints: HINTS,
    mixes: MIXES,
    tip: null,
    flow: 0,
    turnIn: level.every,
  } satisfies Partial<State>);
  if (!findPair(state)) mix(state);
}

/** Finished levels are open, and so are the first few that are not. */
export function isOpen(stars: readonly number[], level: number): boolean {
  if (level < 0 || level >= LEVELS.length) return false;
  if (stars[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!stars[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unfinished one after `level`, else the first of all; -1 when none is left. */
export function nextOf(stars: readonly number[], level: number): number {
  const left = LEVELS.map((_, i) => i).filter((i) => !stars[i]);
  return left.find((i) => i > level && isOpen(stars, i)) ?? left[0] ?? -1;
}

/** The stars a level gives when it is finished with `left` ticks on the clock. */
export function starsFor(level: Level, left: number): number {
  const share = left / (level.seconds * TICK_RATE);
  return share >= STAR_AT[0] ? 3 : share >= STAR_AT[1] ? 2 : 1;
}

/** The ticks a player has to go on with `combo` pairs in a row. */
export const comboTicks = (combo: number) =>
  Math.round(Math.max(3.5, 6 - combo * 0.15) * TICK_RATE);

export const flowOf = (state: State) => {
  const { flows } = levelAt(state.level);
  return flows[state.flow % flows.length] ?? 'still';
};

const boardOf = (state: State) => {
  const { w, h } = levelAt(state.level);
  return { w, h, cells: state.cells };
};

/** The rope between two cells, or `null` when their tiles do not pair. */
export function linkOf(state: State, a: number, b: number): Point[] | null {
  const s = state.cells[a] ?? WATER;
  const t = state.cells[b] ?? WATER;
  if (s < 0 || t < 0 || a === b || state.hats[s] || state.hats[t]) return null;
  if (state.kinds[s] !== state.kinds[t]) return null;
  return pathOf(boardOf(state), a, b);
}

/** The cells of all visible tiles, by animal. */
function visible(state: State): Map<number, number[]> {
  const herds = new Map<number, number[]>();
  state.cells.forEach((tile, cell) => {
    if (tile < 0 || state.hats[tile]) return;
    const kind = state.kinds[tile] as number;
    const herd = herds.get(kind);
    if (herd) herd.push(cell);
    else herds.set(kind, [cell]);
  });
  return herds;
}

/** All pairs that can leave now, as cells; `most` stops the search early. */
export function pairsOf(state: State, most = Number.POSITIVE_INFINITY): [number, number][] {
  const board = boardOf(state);
  const found: [number, number][] = [];
  for (const herd of visible(state).values())
    for (let i = 0; i < herd.length; i++)
      for (let j = i + 1; j < herd.length; j++) {
        const pair: [number, number] = [herd[i] as number, herd[j] as number];
        if (!pathOf(board, ...pair)) continue;
        found.push(pair);
        if (found.length >= most) return found;
      }
  return found;
}

const findPair = (state: State) => pairsOf(state, 1)[0] ?? null;

/**
 * Moves the visible tiles among their places until a pair can leave. Should no order of them do, the
 * hats come off and the weeds go, and at last the tiles take any places at all.
 */
function mix(state: State) {
  const attempt = (places: number[], tiles: number[], tries: number) => {
    for (let i = 0; i < tries; i++) {
      const at = shuffle(state, [...places]);
      for (const cell of places) state.cells[cell] = WATER;
      tiles.forEach((tile, k) => {
        state.cells[at[k] as number] = tile;
      });
      if (findPair(state)) return true;
    }
    return false;
  };
  const seen = [...visible(state).values()].flat();
  const here = (cells: number[]) => cells.map((cell) => state.cells[cell] as number);
  if (seen.length > 1 && attempt(seen, here(seen), 40)) return;
  state.hats = state.hats.map(() => 0);
  state.cells = state.cells.map((c) => (c === WEED ? WATER : c));
  const all = [...visible(state).values()].flat();
  if (findPair(state) || attempt(all, here(all), 40)) return;
  const wide = state.cells.flatMap((c, i) => (c === POLE ? [] : [i]));
  attempt(
    wide,
    state.cells.filter((c) => c >= 0),
    400,
  );
}

/** A pair leaves: what it carries happens, what lies beside it is freed, and the river moves on. */
function leave(state: State, a: number, b: number, path: Point[], emit: Emit) {
  const level = levelAt(state.level);
  const tiles = [state.cells[a] as number, state.cells[b] as number] as const;
  const carries = (mark: Mark) => tiles.some((tile) => state.marks[tile] === mark);
  const herdCells = carries(MARK.horn)
    ? state.cells.flatMap((tile, cell) =>
        tile >= 0 && cell !== a && cell !== b && state.kinds[tile] === state.kinds[tiles[0]]
          ? [cell]
          : [],
      )
    : [];
  const herd = herdCells.map((cell) => state.cells[cell] as number);
  const sun = [...tiles, ...herd].some((tile) => state.marks[tile] === MARK.sun);
  if (sun) state.left = Math.min(level.seconds * TICK_RATE, state.left + SUN);

  state.combo++;
  state.comboLeft = comboTicks(state.combo);
  const each = PAIR_COINS + COMBO_COINS * Math.min(state.combo - 1, MOST_COMBO);
  const coins = each * (1 + herd.length / 2);
  state.purse += coins;
  state.tip = null;

  const gone = [a, b, ...herdCells];
  for (const cell of gone) state.cells[cell] = WATER;
  emit({ kind: 'pair', a: tiles[0], b: tiles[1], path, herd, coins, combo: state.combo, sun });
  free(state, gone, emit);

  if (level.every && --state.turnIn <= 0) {
    state.flow = (state.flow + 1) % level.flows.length;
    state.turnIn = level.every;
    emit({ kind: 'turn' });
  }
  drift(state.cells, flowOf(state), level.w, level.h);

  if (!state.cells.some((c) => c >= 0)) {
    win(state, emit);
    return;
  }
  if (!findPair(state)) {
    mix(state);
    emit({ kind: 'mix', auto: true });
  }
  if (state.combo % HORN_EVERY === 0) blow(state, emit);
}

/** Takes the hats off and the weeds away beside the cells that were just left. */
function free(state: State, gone: number[], emit: Emit) {
  const weeds: number[] = [];
  const tiles: number[] = [];
  for (const cell of gone)
    for (const near of besides(levelAt(state.level), cell)) {
      const what = state.cells[near] as number;
      if (what === WEED) {
        state.cells[near] = WATER;
        weeds.push(near);
      } else if (what >= 0 && state.hats[what]) {
        state.hats[what] = 0;
        tiles.push(what);
      }
    }
  if (weeds.length) emit({ kind: 'weeds', cells: weeds });
  if (tiles.length) emit({ kind: 'hats', tiles });
}

/** The cells above, below, left and right of a cell. */
export function besides({ w, h }: Pick<Level, 'w' | 'h'>, cell: number): number[] {
  const x = cell % w;
  const y = Math.floor(cell / w);
  return [
    ...(x > 0 ? [cell - 1] : []),
    ...(x < w - 1 ? [cell + 1] : []),
    ...(y > 0 ? [cell - w] : []),
    ...(y < h - 1 ? [cell + w] : []),
  ];
}

/** Puts a horn on a tile whose animal has at least two pairs left. */
function blow(state: State, emit: Emit) {
  const fit = [...visible(state).values()]
    .filter((herd) => herd.length >= 4)
    .flat()
    .map((cell) => state.cells[cell] as number)
    .filter((tile) => state.marks[tile] === MARK.none);
  if (!fit.length) return;
  const tile = fit[randomInt(state, fit.length)] as number;
  state.marks[tile] = MARK.horn;
  emit({ kind: 'horn', tile });
}

function win(state: State, emit: Emit) {
  const level = levelAt(state.level);
  const bonus = Math.floor(state.left / TICK_RATE) * SECOND_COINS;
  state.purse += bonus;
  const stars = starsFor(level, state.left);
  const before = state.stars[state.level] ?? 0;
  const best = state.purse > (state.coins[state.level] ?? 0);
  state.stars[state.level] = Math.max(before, stars);
  state.coins[state.level] = Math.max(state.coins[state.level] ?? 0, state.purse);
  state.phase = 'won';
  emit({ kind: 'won', stars, before, bonus, coins: state.purse, best });
}

function act(state: State, input: Input, emit: Emit) {
  if (input.act === 'open') {
    if (!isOpen(state.stars, input.level)) return;
    deal(state, input.level);
    emit({ kind: 'open' });
    return;
  }
  if (state.phase !== 'play') return;
  switch (input.act) {
    case 'pair': {
      const path = linkOf(state, input.a, input.b);
      if (path) leave(state, input.a, input.b, path, emit);
      return;
    }
    case 'hint': {
      if (state.tip || !state.hints) return;
      const pairs = pairsOf(state);
      const pair = pairs[randomInt(state, pairs.length)];
      if (!pair) return;
      state.hints--;
      state.tip = pair;
      emit({ kind: 'hint', a: state.cells[pair[0]] as number, b: state.cells[pair[1]] as number });
      return;
    }
    case 'mix':
      if (!state.mixes) return;
      state.mixes--;
      state.tip = null;
      mix(state);
      emit({ kind: 'mix', auto: false });
      return;
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) act(state, input, emit);
  if (state.phase !== 'play') return;
  if (state.lead > 0) {
    state.lead--;
    return;
  }
  if (state.comboLeft > 0 && --state.comboLeft === 0) state.combo = 0;
  if (--state.left > 0) return;
  state.left = 0;
  state.phase = 'lost';
  emit({ kind: 'lost' });
}
