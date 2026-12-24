import { cos, pick, random, randomInt, sin } from '@xomdao/solo';
import {
  BLAST,
  type Cell,
  CLOCK,
  CLOCK_TICKS,
  COLS,
  CRACKER,
  cellOf,
  type Egg,
  EMPTY,
  type Event,
  GUN,
  type Input,
  KINDS,
  kindOf,
  LINE_Y,
  MAX_COMBO,
  PLAIN,
  ROW_H,
  SHOT_STEP,
  type Shot,
  type Spot,
  type State,
  stickerOf,
  TICK_RATE,
  TOUCH,
  WIDTH,
} from './model.js';
import { part } from './part.js';
import { TUNING } from './tuning.js';

type Emit = (event: Event) => void;

/** Whether a row sits half an egg to the right. */
const shifted = (row: number) => (row & 1) === 1;
export const xOf = (row: number, col: number) => col + (shifted(row) ? 1 : 0.5);
export const yOf = (state: Pick<State, 'top' | 'y'>, row: number) =>
  state.y + (state.top - row) * ROW_H;

export function cellAt({ rows, top }: Pick<State, 'rows' | 'top'>, row: number, col: number): Cell {
  return rows[top - row]?.[col] ?? EMPTY;
}

/** The six places around one, inside the box. */
export function around({ row, col }: Spot): Spot[] {
  const side = shifted(row) ? 1 : -1;
  return [
    { row, col: col - 1 },
    { row, col: col + 1 },
    { row: row + 1, col },
    { row: row + 1, col: col + side },
    { row: row - 1, col },
    { row: row - 1, col: col + side },
  ].filter((s) => s.col >= 0 && s.col < COLS);
}

/** How many kinds a level plays with. */
export const kindsAt = (level: number) =>
  Math.min(KINDS.length, TUNING.kinds + Math.floor((level - 1) / TUNING.levelsPerKind));

/** How far the box comes down in a second. */
export const speedAt = (level: number) =>
  Math.min(TUNING.maxSpeed, TUNING.speed + TUNING.speedPerLevel * (level - 1));

/** Eggs to take down to finish a level. */
export const goalOf = (level: number) => TUNING.goal + TUNING.goalPerLevel * (level - 1);

/**
 * A full row to come in on top: often the same as its neighbours, so there are groups to hit. It
 * follows from the seed, its number and the level, not from what was shot.
 */
function newRow(state: State): Cell[] {
  const row = state.top + 1;
  const kinds = kindsAt(state.level);
  const rng = part(state.seed, 2 * row);
  const under = { rows: [state.fresh], top: state.top };
  const cells: Cell[] = [];
  for (let col = 0; col < COLS; col++) {
    const near = around({ row, col })
      .filter((s) => s.row < row)
      .map((s) => cellAt(under, s.row, s.col))
      .concat(cells[col - 1] ?? EMPTY)
      .filter((cell) => cell !== EMPTY);
    const kind =
      near.length && random(rng) < TUNING.alike ? kindOf(pick(rng, near)) : randomInt(rng, kinds);
    const luck = random(rng);
    const sticker =
      state.level < 2 || luck >= TUNING.crackers + TUNING.clocks
        ? PLAIN
        : luck < TUNING.crackers
          ? CRACKER
          : CLOCK;
    cells.push(cellOf(kind, sticker));
  }
  return cells;
}

function addRow(state: State) {
  state.fresh = newRow(state);
  state.rows.unshift([...state.fresh]);
  state.top++;
  state.y -= ROW_H;
}

/** What to load: one of the kinds still in the box, so no shot is wasted by luck alone. */
function draw(state: State): number {
  const there = new Set<number>();
  for (const row of state.rows) for (const cell of row) if (cell !== EMPTY) there.add(kindOf(cell));
  const kinds = [...there].sort((a, b) => a - b);
  const rng = part(state.seed, 2 * state.drawn++ + 1);
  return kinds.length ? pick(rng, kinds) : randomInt(rng, kindsAt(state.level));
}

export function newRun(seed: number): State {
  const state: State = {
    seed: seed | 0,
    drawn: 0,
    fresh: [],
    rows: [],
    top: -1,
    y: 0.5 + ROW_H * (TUNING.rows - 1),
    shot: null,
    loaded: 0,
    next: 0,
    level: 1,
    downed: 0,
    toward: 0,
    score: 0,
    streak: 0,
    bestCombo: 1,
    held: 0,
    over: false,
  };
  state.y += ROW_H;
  for (let i = 0; i < TUNING.rows; i++) addRow(state);
  state.loaded = draw(state);
  state.next = draw(state);
  return state;
}

/** A shot leaving the muzzle at `aim`. */
export function shotAt(aim: number, kind: number): Shot {
  const angle = (aim * Math.PI) / 18000;
  const dx = sin(angle);
  const dy = -cos(angle);
  return { x: GUN.x + dx * GUN.barrel, y: GUN.y + dy * GUN.barrel, dx, dy, kind };
}

/** Moves a shot `far` along, off the sides of the box; says whether it bounced. */
function move(shot: Shot, far: number): boolean {
  shot.x += shot.dx * far;
  shot.y += shot.dy * far;
  const wall = shot.x < 0.5 ? 0.5 : shot.x > WIDTH - 0.5 ? WIDTH - 0.5 : null;
  if (wall === null) return false;
  shot.x = 2 * wall - shot.x;
  shot.dx = -shot.dx;
  return true;
}

/** Whether a shot touches the top of the box or an egg. */
function touches(state: State, { x, y }: Shot): boolean {
  if (y <= Math.max(0.5, state.y)) return true;
  const middle = state.top - Math.round((y - state.y) / ROW_H);
  for (let row = middle - 1; row <= middle + 1; row++) {
    const near = Math.round(x - xOf(row, 0));
    for (let col = near - 1; col <= near + 1; col++) {
      if (cellAt(state, row, col) === EMPTY) continue;
      const dx = x - xOf(row, col);
      const dy = y - yOf(state, row);
      if (dx * dx + dy * dy < TOUCH * TOUCH) return true;
    }
  }
  return false;
}

/** The empty place nearest to where a shot stopped that hangs on something. */
function placeFor(state: State, { x, y }: Shot): Spot {
  const middle = state.top - Math.round((y - state.y) / ROW_H);
  let best: Spot | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (let row = Math.min(state.top, middle + 2); row >= middle - 2; row--) {
    for (let col = 0; col < COLS; col++) {
      if (cellAt(state, row, col) !== EMPTY) continue;
      const hangs =
        row === state.top || around({ row, col }).some((s) => cellAt(state, s.row, s.col) >= 0);
      if (!hangs) continue;
      const dx = x - xOf(row, col);
      const dy = y - yOf(state, row);
      const far = dx * dx + dy * dy;
      if (far < nearest) {
        nearest = far;
        best = { row, col };
      }
    }
  }
  return best ?? { row: state.top, col: 0 };
}

/** The steps a tick's flight is cut into, short enough never to jump through an egg. */
const CUTS = 2;

/** Where a shot fired now would go: its bends and the place it would stick, for the aiming line. */
export function foresee(state: State, aim: number) {
  const shot = shotAt(aim, 0);
  const path = [{ x: shot.x, y: shot.y }];
  for (let i = 0; i < 400; i++) {
    if (touches(state, shot)) break;
    if (move(shot, SHOT_STEP / CUTS)) path.push({ x: shot.x, y: shot.y });
  }
  path.push({ x: shot.x, y: shot.y });
  return { path, spot: placeFor(state, shot) };
}

/** Every egg joined to `from` through eggs of its kind, itself included. */
export function group(state: State, from: Spot): Egg[] {
  const kind = kindOf(cellAt(state, from.row, from.col));
  return flood(state, [from], (cell) => kindOf(cell) === kind);
}

function flood(state: State, from: Spot[], takes: (cell: Cell) => boolean): Egg[] {
  const seen = new Set<number>();
  const found: Egg[] = [];
  const queue = [...from];
  for (let spot = queue.pop(); spot; spot = queue.pop()) {
    const cell = cellAt(state, spot.row, spot.col);
    const key = spot.row * COLS + spot.col;
    if (cell === EMPTY || seen.has(key) || !takes(cell)) continue;
    seen.add(key);
    found.push({ ...spot, cell });
    queue.push(...around(spot));
  }
  return found;
}

/** The eggs nothing holds up any more. */
function loose(state: State): Egg[] {
  const top = Array.from({ length: COLS }, (_, col) => ({ row: state.top, col }));
  const held = new Set(flood(state, top, () => true).map((e) => e.row * COLS + e.col));
  return eggsOf(state).filter((e) => !held.has(e.row * COLS + e.col));
}

export function eggsOf(state: Pick<State, 'rows' | 'top'>): Egg[] {
  return state.rows.flatMap((cells, i) =>
    cells.flatMap((cell, col) => (cell === EMPTY ? [] : [{ row: state.top - i, col, cell }])),
  );
}

function remove(state: State, eggs: readonly Egg[]) {
  for (const { row, col } of eggs) {
    const cells = state.rows[state.top - row];
    if (cells) cells[col] = EMPTY;
  }
  while (state.rows.length && state.rows.at(-1)?.every((cell) => cell === EMPTY)) state.rows.pop();
}

/** Bursts every firecracker among `eggs`, and those they reach; returns all that go. */
function blow(state: State, eggs: Egg[], emit: Emit): Egg[] {
  const all = eggsOf(state);
  const gone = new Map(eggs.map((e) => [e.row * COLS + e.col, e]));
  for (const at of gone.values()) {
    if (stickerOf(at.cell) !== CRACKER) continue;
    emit({ kind: 'blast', at });
    for (const egg of all) {
      const dx = xOf(egg.row, egg.col) - xOf(at.row, at.col);
      const dy = (egg.row - at.row) * ROW_H;
      if (dx * dx + dy * dy <= BLAST * BLAST) gone.set(egg.row * COLS + egg.col, egg);
    }
  }
  return [...gone.values()];
}

/** What a shot's multiplier is after `streak` shots in a row that took eggs down. */
export const comboOf = (streak: number) => Math.min(MAX_COMBO, 1 + Math.floor(streak / 3));

function land(state: State, shot: Shot, emit: Emit) {
  const spot = placeFor(state, shot);
  while (state.top - spot.row >= state.rows.length) {
    state.rows.push(Array.from({ length: COLS }, () => EMPTY));
  }
  const cells = state.rows[state.top - spot.row] as Cell[];
  const cell = cellOf(shot.kind);
  cells[spot.col] = cell;
  emit({ kind: 'land', x: shot.x, y: shot.y, ...spot, cell });

  const same = group(state, spot);
  if (same.length < 3) {
    state.streak = 0;
    return;
  }
  state.streak++;
  const combo = comboOf(state.streak);
  state.bestCombo = Math.max(state.bestCombo, combo);
  const popped = blow(state, same, emit);
  const points = (popped.length * 10 + (popped.length - 3) * 10) * combo;
  remove(state, popped);
  emit({ kind: 'pop', eggs: popped, points, combo });
  if (popped.some((e) => stickerOf(e.cell) === CLOCK)) {
    state.held = CLOCK_TICKS;
    emit({ kind: 'hold' });
  }
  const falling = loose(state);
  const dropped = falling.length * 20 * combo;
  if (falling.length) {
    remove(state, falling);
    emit({ kind: 'fall', eggs: falling, points: dropped });
  }
  state.score += points + dropped;
  const taken = popped.length + falling.length;
  state.downed += taken;
  state.toward += taken;
  if (state.rows.length === 0) {
    state.score += TUNING.clearPoints;
    emit({ kind: 'clear', points: TUNING.clearPoints });
  }
  if (state.toward >= goalOf(state.level)) {
    state.toward = 0;
    state.level++;
    const more = kindsAt(state.level) > kindsAt(state.level - 1);
    emit({ kind: 'level', level: state.level, newKind: more ? kindsAt(state.level) - 1 : null });
  }
}

/** Whether a shot can go now. */
export const canFire = (state: State) => !state.shot && !state.over;

function act(state: State, input: Input, emit: Emit) {
  if (state.over) return;
  if (input.act === 'swap') {
    [state.loaded, state.next] = [state.next, state.loaded];
    emit({ kind: 'swap' });
    return;
  }
  if (!canFire(state)) return;
  state.shot = shotAt(input.aim, state.loaded);
  emit({ kind: 'fire', aim: input.aim, egg: state.loaded });
  state.loaded = state.next;
  state.next = draw(state);
}

/** How much lower the box is after one more tick. */
export function fallOf(state: State): number {
  if (state.held > 0 || state.over) return 0;
  // A box nearly empty comes down fast: waiting for eggs is no fun.
  const depth = state.y + (state.rows.length - 1) * ROW_H;
  const hurry = depth < TUNING.shallow ? TUNING.hurry : speedAt(state.level);
  return hurry / TICK_RATE;
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) act(state, input, emit);
  if (state.shot) {
    for (let i = 0; i < CUTS && state.shot; i++) {
      const { shot } = state;
      if (move(shot, SHOT_STEP / CUTS)) emit({ kind: 'bounce', x: shot.x, y: shot.y });
      if (!touches(state, shot)) continue;
      state.shot = null;
      land(state, shot, emit);
    }
  }
  state.y += fallOf(state);
  if (state.held > 0) state.held--;
  while (state.y > 0.5 || state.rows.length === 0) addRow(state);
  if (state.y + (state.rows.length - 1) * ROW_H > LINE_Y) {
    state.over = true;
    emit({ kind: 'over' });
  }
}
