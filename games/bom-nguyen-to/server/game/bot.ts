/**
 * The computer player. It plans on whole cells: it flees any cell an explosion or a falling ring
 * will reach (in time, counting chains), places a bomb only when a way out exists, picks up
 * what lies near, and otherwise walks to where a bomb would break crates or catch an enemy.
 * From Vừa up it uses its skill and dashes away from danger.
 */
import type { RealtimeBotContext } from '@xomdao/sdk';
import {
  blastCells,
  bombFor,
  canAct,
  cellOf,
  explosionTimes,
  frostCells,
  gustCells,
  hostile,
  tileAt,
} from './arena.js';
import {
  BLAST_TICKS,
  type Bomb,
  type BotLevel,
  type Cell,
  COLS,
  type Dir,
  ELEMENTS,
  fightAt,
  type Input,
  MAX_HP,
  MAX_RINGS,
  type Options,
  type Player,
  ringAt,
  ringOf,
  type State,
} from './model.js';

const STEP_TICKS = 7;
/** The fewest ticks a cell can take, dashing at top speed: the planner never counts on less. */
const FAST_TICKS = 3;
const HORIZON = 12;

interface Level {
  think: number;
  slip: number;
  /** Whether it uses its skill and dash. */
  skills: boolean;
  /** How far (in steps) it goes out of its way for a pickup. */
  greed: number;
}

const LEVELS: Record<BotLevel, Level> = {
  easy: { think: 6, slip: 0.2, skills: false, greed: 3 },
  normal: { think: 3, slip: 0.04, skills: true, greed: 5 },
  hard: { think: 1, slip: 0, skills: true, greed: 7 },
};

const MOVES: readonly { dir: Dir; dx: number; dy: number }[] = [
  { dir: 'up', dx: 0, dy: -1 },
  { dir: 'down', dx: 0, dy: 1 },
  { dir: 'left', dx: -1, dy: 0 },
  { dir: 'right', dx: 1, dy: 0 },
];

type Danger = Map<number, [number, number][]>;

const index = (x: number, y: number) => y * COLS + x;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

export function botInput(ctx: RealtimeBotContext<State, Options>): Input | null {
  const { state, player, tick, rng } = ctx;
  const me = state.players[player.seat];
  if (!me) return null;
  if (state.phase === 'pick') {
    if (me.ready || tick < 12 + player.seat * 9) return null;
    const pick = ELEMENTS[Math.floor(rng() * ELEMENTS.length)] ?? 'fire';
    return { move: 'none', pick, ready: true };
  }
  const level = LEVELS[ctx.options.level];
  if (!canAct(me) || tick < fightAt(state)) return null;
  if ((tick + player.seat) % level.think !== 0) return null;
  const here = cellOf(me);
  const danger = dangers(state, tick);
  if (rng() < level.slip) {
    // A slip is a wander into some cell nothing threatens, never a step into a blast.
    const safe = MOVES.filter(
      (m) =>
        open(state, state.bombs, here.x + m.dx, here.y + m.dy) &&
        !danger.has(index(here.x + m.dx, here.y + m.dy)),
    );
    return { move: safe[Math.floor(rng() * safe.length)]?.dir ?? 'none' };
  }
  if (danger.has(index(here.x, here.y))) {
    const move = findEscape(state, danger, here, state.bombs) ?? centre(me);
    const hurry = level.skills && me.dashCd === 0 && move !== 'none';
    return { move, ...(hurry && { dash: true }) };
  }

  if (level.skills && me.skillCd === 0) {
    const skill = skillNow(state, me, here);
    if (skill) return { move: 'none', skill: true };
  }

  if (bombValue(state, me, here, true) > 0 && canBomb(state, me)) {
    const bomb = bombFor(me, here);
    const way = findEscape(state, dangers(state, tick, bomb), here, [...state.bombs, bomb]);
    if (way !== null) {
      // Turn the boost on first, then bomb on the next thought.
      if (level.skills && me.skillCd === 0 && me.element !== 'ice' && me.element !== 'wind')
        return { move: 'none', skill: true };
      return { move: way, bomb: true };
    }
  }

  const wantsItem = (cell: Cell) =>
    state.items.some((i) => same(i, cell) && (i.kind !== 'heal' || me.hp < MAX_HP));
  const item = walkTo(state, danger, here, wantsItem, level.greed);
  if (item) return { move: item };
  const crates = (cell: Cell) => bombValue(state, me, cell, false) > 0;
  const people = (cell: Cell) => bombValue(state, me, cell, true) > crateCount(state, me, cell);
  return {
    move: walkTo(state, danger, here, people) ?? walkTo(state, danger, here, crates) ?? centre(me),
  };
}

/** A step back to the middle of the cell, so a stop never leaves it on the edge of the next. */
function centre(me: Player): Dir {
  const dx = Math.floor(me.x) + 0.5 - me.x;
  const dy = Math.floor(me.y) + 0.5 - me.y;
  if (Math.abs(dx) > 0.2) return dx > 0 ? 'right' : 'left';
  if (Math.abs(dy) > 0.2) return dy > 0 ? 'down' : 'up';
  return 'none';
}

/** Whether the ice or wind skill would catch an enemy now. */
function skillNow(state: State, me: Player, here: Cell) {
  const cells =
    me.element === 'ice'
      ? frostCells(state.rows, here)
      : me.element === 'wind'
        ? gustCells(state.rows, here, me.facing)
        : [];
  return state.players.some(
    (p) =>
      p.seat !== me.seat &&
      p.out === null &&
      hostile(state, me.seat, p) &&
      cells.some((c) => same(c, cellOf(p))),
  );
}

function canBomb(state: State, me: Player) {
  const at = cellOf(me);
  return (
    state.bombs.filter((b) => b.owner === me.seat).length < me.bombs &&
    !state.bombs.some((b) => same(b, at))
  );
}

/** Every cell an explosion or a ring will fill, with when, in ticks from now. */
function dangers(state: State, tick: number, extra?: Bomb): Danger {
  const danger: Danger = new Map();
  const add = (cell: Cell, window: [number, number]) => {
    const key = index(cell.x, cell.y);
    danger.set(key, [...(danger.get(key) ?? []), window]);
  };
  const bombs = extra ? [...state.bombs, extra] : state.bombs;
  const times = explosionTimes(state.rows, bombs);
  bombs.forEach((bomb, i) => {
    const at = times[i] as number;
    for (const cell of blastCells(state.rows, bomb)) add(cell, [at, at + BLAST_TICKS]);
  });
  for (const blast of state.blasts) {
    if (blast.damage > 0) for (const cell of blast.cells) add(cell, [0, blast.left]);
  }
  if (state.rings < MAX_RINGS) {
    const falls = ringAt(state, state.rings) - tick;
    if (falls < HORIZON * STEP_TICKS) {
      for (let y = 0; y < state.rows.length; y++)
        for (let x = 0; x < COLS; x++)
          if (ringOf(x, y) === state.rings) add({ x, y }, [Math.max(0, falls - 4), 1e9]);
    }
  }
  return danger;
}

/** Crates a bomb at `cell` would break, plus 3 for each enemy it would catch. */
function bombValue(state: State, me: Player, cell: Cell, hunts: boolean) {
  let value = 0;
  for (const c of blastCells(state.rows, bombFor(me, cell))) {
    if (tileAt(state.rows, c.x, c.y) === 'c') value += 1;
    if (!hunts) continue;
    const caught = state.players.some(
      (p) => p.seat !== me.seat && p.out === null && p.side !== me.side && same(cellOf(p), c),
    );
    if (caught) value += 3;
  }
  return value;
}

function crateCount(state: State, me: Player, cell: Cell) {
  return blastCells(state.rows, bombFor(me, cell)).filter(
    (c) => tileAt(state.rows, c.x, c.y) === 'c',
  ).length;
}

function open(state: State, bombs: readonly Bomb[], x: number, y: number) {
  return tileAt(state.rows, x, y) === '.' && !bombs.some((b) => b.x === x && b.y === y);
}

/**
 * The first step of the shortest way, looking ahead in time, to a cell nothing will touch again
 * without standing in a blast on the way: a direction, or `null` when there is none.
 */
function findEscape(state: State, danger: Danger, start: Cell, bombs: readonly Bomb[]): Dir | null {
  interface Node {
    x: number;
    y: number;
    k: number;
    first: Dir | null;
  }
  const seen = new Set<string>();
  const queue: Node[] = [{ ...start, k: 0, first: null }];
  while (queue.length) {
    const node = queue.shift() as Node;
    const windows = danger.get(index(node.x, node.y)) ?? [];
    if (windows.every(([, to]) => to <= node.k * FAST_TICKS)) return node.first ?? 'none';
    if (node.k >= HORIZON) continue;
    // The next cell may be reached as early as a dash allows and left as late as a walk does.
    const early = node.k * FAST_TICKS;
    const late = (node.k + 2) * STEP_TICKS;
    for (const { dir, dx, dy } of [{ dir: 'none' as Dir, dx: 0, dy: 0 }, ...MOVES]) {
      const x = node.x + dx;
      const y = node.y + dy;
      if (dir !== 'none' && !open(state, bombs, x, y)) continue;
      const burns = (danger.get(index(x, y)) ?? []).some(([a, b]) => a < late && b > early);
      const key = `${x},${y},${node.k + 1}`;
      if (burns || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x, y, k: node.k + 1, first: node.first ?? dir });
    }
  }
  return null;
}

/** The first step of the shortest safe way to a cell where `wanted`, at most `limit` steps away. */
function walkTo(
  state: State,
  danger: Danger,
  start: Cell,
  wanted: (cell: Cell) => boolean,
  limit = Number.POSITIVE_INFINITY,
): Dir | null {
  const seen = new Set<number>([index(start.x, start.y)]);
  const queue: { x: number; y: number; d: number; first: Dir | null }[] = [
    { ...start, d: 0, first: null },
  ];
  while (queue.length) {
    const node = queue.shift() as (typeof queue)[number];
    if (node.first !== null && wanted(node)) return node.first;
    if (node.d >= limit) continue;
    for (const { dir, dx, dy } of MOVES) {
      const x = node.x + dx;
      const y = node.y + dy;
      const key = index(x, y);
      if (seen.has(key) || !open(state, state.bombs, x, y) || danger.has(key)) continue;
      seen.add(key);
      queue.push({ x, y, d: node.d + 1, first: node.first ?? dir });
    }
  }
  return null;
}
