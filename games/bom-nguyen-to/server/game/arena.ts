/** The garden's rules as pure functions over the State: walking, bombs, skills, pickups, rings. */
import type { Rng } from '@xomdao/sdk';
import {
  BLAST_TICKS,
  BOMB_DAMAGE,
  BOMBS,
  BOOST_TICKS,
  type Bomb,
  type BombKind,
  type Cell,
  COLS,
  DASH_COOLDOWN,
  DASH_FACTOR,
  DASH_TICKS,
  DELTA,
  DROP_CHANCE,
  ELEMENTS,
  type Facing,
  FIRE_DAMAGE,
  FREEZE_TICKS,
  FROST_RANGE,
  FUSE_TICKS,
  GUARD_TICKS,
  GUST_DAMAGE,
  GUST_PUSH,
  GUST_RANGE,
  HEAL,
  type Item,
  type ItemKind,
  MAX_BOMBS,
  MAX_HP,
  MAX_RANGE,
  MAX_RINGS,
  MAX_SPEED,
  type Player,
  RANGE,
  ROWS,
  ringAt,
  ringOf,
  SKILL_COOLDOWN,
  SLOW_TICKS,
  SPEED,
  SPEED_UP,
  STUN_TICKS,
  type State,
  TICK_RATE,
  type Tile,
  ZAP_DAMAGE,
  ZAP_REACH,
} from './model.js';

/** Where seats start: opposite corners first, so two players face each other. */
export const SPAWNS: readonly Cell[] = [
  { x: 0, y: 0 },
  { x: COLS - 1, y: ROWS - 1 },
  { x: COLS - 1, y: 0 },
  { x: 0, y: ROWS - 1 },
];

const CRATE_CHANCE = 0.7;
const EPS = 1e-9;
const FACINGS: readonly Facing[] = ['up', 'down', 'left', 'right'];
const ITEM_KINDS: readonly ItemKind[] = ['heal', 'range', 'bomb', 'speed'];

export function newArena(seats: number, teams: boolean, rng: Rng): State {
  const rows: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    let row = '';
    for (let x = 0; x < COLS; x++) {
      if (x % 2 === 1 && y % 2 === 1) row += '#';
      else if (SPAWNS.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) <= 2)) row += '.';
      else row += rng() < CRATE_CHANCE ? 'c' : '.';
    }
    rows.push(row);
  }
  const players = Array.from({ length: seats }, (_, seat): Player => {
    const spawn = SPAWNS[seat % SPAWNS.length] as Cell;
    return {
      seat,
      side: teams ? seat % 2 : seat,
      element: ELEMENTS[seat % ELEMENTS.length] ?? 'fire',
      ready: false,
      x: spawn.x + 0.5,
      y: spawn.y + 0.5,
      hp: MAX_HP,
      move: 'none',
      facing: spawn.y === 0 ? 'down' : 'up',
      speed: SPEED,
      range: RANGE,
      bombs: BOMBS,
      guard: 0,
      skillCd: 0,
      boost: 0,
      dash: 0,
      dashCd: 0,
      frozen: 0,
      stunned: 0,
      slowed: 0,
      out: null,
    };
  });
  return {
    phase: 'pick',
    startAt: 0,
    rows,
    players,
    bombs: [],
    blasts: [],
    items: [],
    rings: 0,
    zaps: [],
    nextId: 0,
  };
}

export function copyState(state: State): State {
  return {
    ...state,
    rows: [...state.rows],
    players: state.players.map((p) => ({ ...p })),
    bombs: state.bombs.map((b) => ({ ...b, free: [...b.free] })),
    blasts: state.blasts.map((b) => ({ ...b })),
    items: state.items.map((i) => ({ ...i })),
    zaps: [...state.zaps],
  };
}

/** The tile at a cell; outside the garden counts as a pillar. */
export function tileAt(rows: readonly string[], x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return (rows[y]?.[x] ?? '#') as Tile;
}

const solid = (tile: Tile) => tile === '#' || tile === 'x';

export function cellOf(p: { x: number; y: number }): Cell {
  return { x: Math.floor(p.x), y: Math.floor(p.y) };
}

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

/** Whether a player can act at all: standing, not frozen and not stunned. */
export const canAct = (p: Player) => p.out === null && p.frozen <= 0 && p.stunned <= 0;

/** Whether `a` may hurt `b`: themselves, or someone on another side. */
export const hostile = (state: State, owner: number, target: Player) =>
  owner === target.seat || state.players[owner]?.side !== target.side;

function blocked(state: State, seat: number, x: number, y: number) {
  if (tileAt(state.rows, x, y) !== '.') return true;
  return state.bombs.some((b) => b.x === x && b.y === y && !b.free.includes(seat));
}

/** Cells a player crosses this tick. */
export function stride(p: Player) {
  return (p.speed / TICK_RATE) * (p.dash > 0 ? DASH_FACTOR : 1) * (p.slowed > 0 ? 0.5 : 1);
}

/**
 * Walks a player one tick along the direction they hold, on lanes through cell centres: turning
 * first slides them onto the new lane, and anything in the way stops them mid-cell. Mutates `p`.
 */
export function walk(state: State, p: Player) {
  if (p.move === 'none' || !canAct(p)) return;
  const horizontal = p.move === 'left' || p.move === 'right';
  const sign = p.move === 'right' || p.move === 'down' ? 1 : -1;
  const size = horizontal ? COLS : ROWS;
  const across = horizontal ? 'y' : 'x';
  const along = horizontal ? 'x' : 'y';

  let budget = stride(p);
  const offset = Math.floor(p[across]) + 0.5 - p[across];
  if (Math.abs(offset) > EPS) {
    const slide = Math.min(budget, Math.abs(offset));
    p[across] += Math.sign(offset) * slide;
    budget -= slide;
  }
  const lane = Math.floor(p[across]);
  let u = sign > 0 ? p[along] : size - p[along];
  while (budget > EPS) {
    const cell = Math.floor(u);
    const centre = cell + 0.5;
    let move: number;
    if (u < centre - EPS) move = Math.min(budget, centre - u);
    else {
      const next = sign > 0 ? cell + 1 : size - 1 - (cell + 1);
      if (horizontal ? blocked(state, p.seat, next, lane) : blocked(state, p.seat, lane, next))
        break;
      move = Math.min(budget, cell + 1.5 - u);
    }
    u += move;
    budget -= move;
  }
  p[along] = sign > 0 ? u : size - u;
}

/** The kind of bomb `p` would place now: their element while boosted (ice has none). */
export function bombKind(p: Player): BombKind {
  return p.boost > 0 && p.element !== 'ice' ? p.element : 'plain';
}

/** A bomb `p` would place at `at`, not yet on the garden. */
export function bombFor(p: Player, at: Cell, id = -1): Bomb {
  const kind = bombKind(p);
  return {
    id,
    owner: p.seat,
    x: at.x,
    y: at.y,
    fuse: FUSE_TICKS,
    frozen: 0,
    kind,
    range: Math.min(MAX_RANGE + 1, p.range + (kind === 'fire' ? 1 : 0)),
    facing: p.facing,
    free: [p.seat],
  };
}

export function placeBomb(state: State, p: Player) {
  if (!canAct(p)) return;
  const at = cellOf(p);
  if (state.bombs.filter((b) => b.owner === p.seat).length >= p.bombs) return;
  if (state.bombs.some((b) => same(b, at))) return;
  const bomb = bombFor(p, at, state.nextId++);
  bomb.free = state.players.filter((o) => o.out === null && same(cellOf(o), at)).map((o) => o.seat);
  state.bombs.push(bomb);
}

/** Adds the cells of a ray from `from`, `n` cells along (dx, dy): stopped by stone, and after a crate. */
function ray(rows: readonly string[], from: Cell, dx: number, dy: number, n: number, out: Cell[]) {
  for (let i = 1; i <= n; i++) {
    const cell = { x: from.x + dx * i, y: from.y + dy * i };
    const tile = tileAt(rows, cell.x, cell.y);
    if (solid(tile)) return;
    out.push(cell);
    if (tile === 'c') return;
  }
}

/**
 * The cells a bomb's explosion fills. A plain, fire or wind bomb is a cross; water is three
 * parallel lines along the axis it faces; lightning one long line.
 */
export function blastCells(rows: readonly string[], bomb: Omit<Bomb, 'free' | 'id'>): Cell[] {
  const at = { x: bomb.x, y: bomb.y };
  const cells: Cell[] = [at];
  const axis = DELTA[bomb.facing];
  const back = { dx: -axis.dx, dy: -axis.dy };
  if (bomb.kind === 'lightning') {
    for (const d of [axis, back]) ray(rows, at, d.dx, d.dy, bomb.range * 2 + 1, cells);
  } else if (bomb.kind === 'water') {
    for (const side of [-1, 0, 1]) {
      const lane = { x: at.x + axis.dy * side, y: at.y + axis.dx * side };
      if (side !== 0) {
        const tile = tileAt(rows, lane.x, lane.y);
        if (solid(tile)) continue;
        cells.push(lane);
        if (tile === 'c') continue;
      }
      for (const d of [axis, back]) ray(rows, lane, d.dx, d.dy, bomb.range, cells);
    }
  } else {
    for (const f of FACINGS) ray(rows, at, DELTA[f].dx, DELTA[f].dy, bomb.range, cells);
  }
  return cells;
}

/** When each bomb explodes, in ticks from now, counting chain reactions. Same order as `bombs`. */
export function explosionTimes(rows: readonly string[], bombs: readonly Bomb[]): number[] {
  const at = bombs.map((b) => b.fuse + Math.max(0, b.frozen));
  const reach = bombs.map((b) => blastCells(rows, b));
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i < bombs.length; i++) {
      for (let j = 0; j < bombs.length; j++) {
        const other = bombs[j] as Bomb;
        if (!reach[i]?.some((c) => same(c, other))) continue;
        if ((at[i] as number) < (at[j] as number)) {
          at[j] = at[i] as number;
          changed = true;
        }
      }
    }
  }
  return at;
}

/** The cells of the ice skill's frost: a cross from the caster that crates and stone stop. */
export function frostCells(rows: readonly string[], at: Cell): Cell[] {
  const cells: Cell[] = [at];
  for (const f of FACINGS) {
    for (let i = 1; i <= FROST_RANGE; i++) {
      const cell = { x: at.x + DELTA[f].dx * i, y: at.y + DELTA[f].dy * i };
      if (tileAt(rows, cell.x, cell.y) !== '.') break;
      cells.push(cell);
    }
  }
  return cells;
}

/** The cells of the wind skill's gust: ahead of the caster until stone or a crate. */
export function gustCells(rows: readonly string[], at: Cell, facing: Facing): Cell[] {
  const cells: Cell[] = [];
  const d = DELTA[facing];
  for (let i = 1; i <= GUST_RANGE; i++) {
    const cell = { x: at.x + d.dx * i, y: at.y + d.dy * i };
    if (tileAt(rows, cell.x, cell.y) !== '.') break;
    cells.push(cell);
  }
  return cells;
}

function hurt(p: Player, damage: number, tick: number) {
  if (p.out !== null || p.guard > 0) return false;
  p.hp = Math.max(0, p.hp - damage);
  p.guard = GUARD_TICKS;
  if (p.hp === 0) knockOut(p, tick);
  return true;
}

function knockOut(p: Player, tick: number) {
  p.out = tick;
  p.move = 'none';
  p.hp = 0;
}

/** Whether a cell is free to be pushed into: grass, no bomb and no one standing. */
function roomy(state: State, cell: Cell) {
  return (
    tileAt(state.rows, cell.x, cell.y) === '.' &&
    !state.bombs.some((b) => same(b, cell)) &&
    !state.players.some((p) => p.out === null && same(cellOf(p), cell))
  );
}

/** Pushes a player one cell along (dx, dy) when there is room. */
function knock(state: State, p: Player, dx: number, dy: number) {
  const at = cellOf(p);
  const to = { x: at.x + dx, y: at.y + dy };
  if ((dx === 0 && dy === 0) || !roomy(state, to)) return;
  p.x = to.x + 0.5;
  p.y = to.y + 0.5;
}

/** The player's skill: a boost for bombs, a frost round them or a gust ahead. Mutates. */
export function useSkill(state: State, p: Player, tick: number) {
  if (!canAct(p) || p.skillCd > 0) return;
  p.skillCd = SKILL_COOLDOWN;
  const at = cellOf(p);
  if (p.element !== 'ice') p.boost = BOOST_TICKS;
  if (p.element === 'ice') {
    const cells = frostCells(state.rows, at);
    for (const o of state.players) {
      if (o.seat === p.seat || o.out !== null || !hostile(state, p.seat, o)) continue;
      if (!cells.some((c) => same(c, cellOf(o)))) continue;
      o.frozen = FREEZE_TICKS;
      o.move = 'none';
      o.dash = 0;
    }
    for (const b of state.bombs) if (cells.some((c) => same(c, b))) b.frozen = FREEZE_TICKS;
    state.blasts.push(flash(state, p, 'frost', cells, 12));
  } else if (p.element === 'wind') {
    const cells = gustCells(state.rows, at, p.facing);
    const d = DELTA[p.facing];
    const bomb = state.bombs.find((b) => cells.some((c) => same(c, b)));
    if (bomb) {
      for (let i = 0; i < GUST_PUSH; i++) {
        const to = { x: bomb.x + d.dx, y: bomb.y + d.dy };
        if (!roomy(state, to)) break;
        bomb.x = to.x;
        bomb.y = to.y;
        bomb.free = [];
      }
    }
    for (const o of state.players) {
      if (o.seat === p.seat || o.out !== null || !hostile(state, p.seat, o)) continue;
      if (!cells.some((c) => same(c, cellOf(o)))) continue;
      if (hurt(o, GUST_DAMAGE, tick + 1)) knock(state, o, d.dx, d.dy);
    }
    state.blasts.push(flash(state, p, 'gust', cells, 10));
  }
}

function flash(state: State, p: Player, kind: 'frost' | 'gust', cells: Cell[], left: number) {
  const at = cellOf(p);
  return { id: state.nextId++, owner: p.seat, kind, cells, x: at.x, y: at.y, damage: 0, left };
}

export function dash(p: Player) {
  if (!canAct(p) || p.dashCd > 0) return;
  p.dash = DASH_TICKS;
  p.dashCd = DASH_COOLDOWN;
}

/**
 * Bombs burn down and go off (with chains); explosions break crates, leave pickups, destroy
 * old pickups and hurt; lightning jumps to one more enemy nearby. `tick` is the tick count
 * after this one. Mutates.
 */
export function burn(state: State, tick: number, rng: Rng) {
  for (const bomb of state.bombs) {
    bomb.free = bomb.free.filter((seat) => {
      const p = state.players[seat];
      return p !== undefined && p.out === null && same(cellOf(p), bomb);
    });
    if (bomb.frozen > 0) bomb.frozen--;
    else bomb.fuse--;
  }

  const times = explosionTimes(state.rows, state.bombs);
  const going = state.bombs.filter((_, i) => (times[i] as number) <= 0);
  if (going.length) {
    const crates: Cell[] = [];
    const fresh: Cell[][] = [];
    for (const bomb of going) {
      const cells = blastCells(state.rows, bomb);
      fresh.push(cells);
      crates.push(...cells.filter((c) => tileAt(state.rows, c.x, c.y) === 'c'));
      state.blasts.push({
        id: state.nextId++,
        owner: bomb.owner,
        kind: bomb.kind,
        cells,
        x: bomb.x,
        y: bomb.y,
        damage: BOMB_DAMAGE + (bomb.kind === 'fire' ? FIRE_DAMAGE : 0),
        left: BLAST_TICKS,
      });
    }
    state.items = state.items.filter((i) => !fresh.some((cells) => cells.some((c) => same(c, i))));
    state.bombs = state.bombs.filter((b) => !going.includes(b));
    for (const { x, y } of crates) {
      const row = state.rows[y] as string;
      if (row[x] !== 'c') continue;
      state.rows[y] = `${row.slice(0, x)}.${row.slice(x + 1)}`;
      if (rng() < DROP_CHANCE) {
        const kind = ITEM_KINDS[Math.floor(rng() * ITEM_KINDS.length)] ?? 'heal';
        state.items.push({ id: state.nextId++, kind, x, y });
      }
    }
    for (const bomb of going) if (bomb.kind === 'lightning') zap(state, bomb, tick);
  }

  for (const p of state.players) {
    if (p.out === null && p.guard <= 0) {
      const at = cellOf(p);
      const hit = state.blasts
        .filter((b) => b.damage > 0 && hostile(state, b.owner, p))
        .filter((b) => b.cells.some((c) => same(c, at)))
        .sort((a, b) => b.damage - a.damage)[0];
      if (hit && hurt(p, hit.damage, tick)) {
        if (hit.kind === 'water') p.slowed = SLOW_TICKS;
        if (hit.kind === 'lightning') {
          p.stunned = STUN_TICKS;
          p.dash = 0;
        }
        if (hit.kind === 'wind')
          knock(state, p, Math.sign(at.x - hit.x), at.x === hit.x ? Math.sign(at.y - hit.y) : 0);
        continue;
      }
    }
    if (p.guard > 0) p.guard--;
  }
  for (const blast of state.blasts) blast.left--;
  state.blasts = state.blasts.filter((b) => b.left > 0);
  state.zaps = state.zaps.filter((z) => tick - z.at < 10);
}

/** A lightning bomb's jump: 20 damage to the nearest enemy within reach that the blast missed. */
function zap(state: State, bomb: Bomb, tick: number) {
  const cells = blastCells(state.rows, bomb);
  let best: Player | null = null;
  let bestD = ZAP_REACH;
  for (const p of state.players) {
    if (p.out !== null || p.seat === bomb.owner || !hostile(state, bomb.owner, p)) continue;
    if (cells.some((c) => same(c, cellOf(p)))) continue;
    const d = Math.hypot(p.x - (bomb.x + 0.5), p.y - (bomb.y + 0.5));
    if (d <= bestD) {
      best = p;
      bestD = d;
    }
  }
  if (!best || best.guard > 0) return;
  best.hp = Math.max(0, best.hp - ZAP_DAMAGE);
  if (best.hp === 0) knockOut(best, tick);
  state.zaps.push({ from: { x: bomb.x, y: bomb.y }, to: best.seat, at: tick });
}

/** A player on a pickup takes it. Mutates. */
export function pickUp(state: State, p: Player) {
  if (p.out !== null) return;
  const at = cellOf(p);
  const item = state.items.find((i) => same(i, at));
  if (!item) return;
  state.items = state.items.filter((i) => i !== item);
  apply(p, item);
}

function apply(p: Player, item: Item) {
  if (item.kind === 'heal') p.hp = Math.min(MAX_HP, p.hp + HEAL);
  else if (item.kind === 'range') p.range = Math.min(MAX_RANGE, p.range + 1);
  else if (item.kind === 'bomb') p.bombs = Math.min(MAX_BOMBS, p.bombs + 1);
  else p.speed = Math.min(MAX_SPEED, Math.round((p.speed + SPEED_UP) * 10) / 10);
}

/** Lowers every timer on the player by one tick. */
export function cool(p: Player) {
  for (const key of ['skillCd', 'boost', 'dash', 'dashCd', 'frozen', 'stunned', 'slowed'] as const)
    if (p[key] > 0) p[key]--;
}

/** Drops the next ring of stone when its time comes: whoever stands in it is out. Mutates. */
export function shrink(state: State, tick: number) {
  if (state.rings >= MAX_RINGS || tick < ringAt(state, state.rings)) return;
  const ring = state.rings++;
  state.rows = state.rows.map((row, y) =>
    [...row].map((t, x) => (ringOf(x, y) === ring ? 'x' : t)).join(''),
  );
  const closed = (c: Cell) => ringOf(c.x, c.y) === ring;
  for (const p of state.players) if (p.out === null && closed(cellOf(p))) knockOut(p, tick);
  state.bombs = state.bombs.filter((b) => !closed(b));
  state.items = state.items.filter((i) => !closed(i));
}

/** Every side's standing: whether anyone of it stands, its HP left and its last knock-out. */
export function sides(state: State) {
  const by = new Map<number, { standing: boolean; hp: number; last: number }>();
  for (const p of state.players) {
    const side = by.get(p.side) ?? { standing: false, hp: 0, last: -1 };
    if (p.out === null) {
      side.standing = true;
      side.hp += p.hp;
    } else side.last = Math.max(side.last, p.out);
    by.set(p.side, side);
  }
  return by;
}

/** Places by side: standing beats out, then more HP, then who lasted longer; equal sides share. */
export function placesOf(state: State): number[] {
  const all = sides(state);
  type Side = { standing: boolean; hp: number; last: number };
  const better = (a: Side, b: Side) => {
    if (a.standing !== b.standing) return a.standing;
    if (a.standing) return a.hp > b.hp;
    return a.last > b.last;
  };
  return state.players.map((p) => {
    const mine = all.get(p.side) as Side;
    return 1 + state.players.filter((o) => better(all.get(o.side) as Side, mine)).length;
  });
}
