import { EDGE, type Level, readLevel, WATER } from './levels.js';
import {
  ALL,
  BLAST,
  type Event,
  type Input,
  LONGEST_WAIT,
  OPEN,
  PULL,
  RELOAD,
  ROT,
  SEALS,
  SLING,
  SPEED,
  type State,
  TICK_RATE,
  WIN_WAIT,
} from './model.js';
import { advance, type Body, type Push, wake, wakeAround } from './physics.js';
import { BITE, FRUITS, type Fruit, pieceOf, SEED, shapeOf } from './pieces.js';

type Emit = (event: Event) => void;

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

/** Physics runs this many steps a tick, so that nothing flies through a post. */
const STEPS = 2;
const H = 1 / TICK_RATE / STEPS;
/** The way a banana is pulled back once it turns (m/s²), and the most speed that gives it. */
const RETURN = 46;

export function newRun(): State {
  const state = {
    seals: ALL.map(() => 0),
    lost: ALL.map(() => 0),
  } as State;
  begin(state, 0);
  return state;
}

/** Sets a level out. The fields are always set in the same order: copies are compared as text. */
export function begin(state: State, index: number, level = levelAt(index)) {
  const { seals, lost } = state;
  const fresh: State = {
    level: index,
    phase: 'aim',
    bodies: level.bodies.map((b) => ({ ...b })),
    touch: [],
    next: level.bodies.length + 1,
    shot: 0,
    live: null,
    rotting: [],
    fuses: [],
    wait: 0,
    jar: false,
    seals,
    lost,
  };
  Object.assign(state, fresh);
}

/** Solved levels are open, and so are the first few that are not. */
export function isOpen(seals: readonly number[], level: number): boolean {
  if (level < 0 || level >= ALL.length) return false;
  if (seals[level]) return true;
  let before = 0;
  for (let i = 0; i < level; i++) if (!seals[i]) before++;
  return before < OPEN;
}

/** The level to go on with: the first unsolved one after `level`, else the first of all; -1 when none is left. */
export function nextOf(seals: readonly number[], level: number): number {
  const left = ALL.map((_, i) => i).filter((i) => !seals[i]);
  return left.find((i) => i > level && isOpen(seals, i)) ?? left[0] ?? -1;
}

export const countSeals = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const total = (seals: readonly number[]) =>
  seals.reduce((sum, bits) => sum + countSeals(bits), 0);

export const isRat = (kind: string) => pieceOf(kind).what === 'rat';
export const isFruit = (kind: string) => pieceOf(kind).what === 'fruit';
export const ratsLeft = (state: State) => state.bodies.filter((b) => isRat(b.kind)).length;

/** A pull as the sling takes it: no further than it goes; `null` when it is too short to shoot. */
export function pullOf(x: number, y: number): { x: number; y: number } | null {
  const far = Math.sqrt(x * x + y * y);
  if (far < PULL.least) return null;
  const k = Math.min(1, PULL.most / far);
  return { x: x * k, y: y * k };
}

/** Where a fruit starts and how fast, for a pull. */
export function launchOf(pull: { x: number; y: number }) {
  const k = SPEED / PULL.most;
  return {
    x: SLING.x + pull.x / 100,
    y: SLING.y + pull.y / 100,
    vx: -pull.x * k,
    vy: -pull.y * k,
  };
}

function add(state: State, kind: string, at: { x: number; y: number; vx: number; vy: number }) {
  const body: Body = {
    ...{ id: state.next++, kind, x: at.x, y: at.y, a: 0, vx: at.vx, vy: at.vy, w: 0 },
    ...{ hp: pieceOf(kind).hp, slow: 0, asleep: false },
  };
  state.bodies.push(body);
  return body;
}

function act(state: State, level: Level, input: Input, emit: Emit) {
  switch (input.act) {
    case 'open':
      if (!isOpen(state.seals, input.level)) return;
      begin(state, input.level);
      emit({ kind: 'open' });
      return;
    case 'again':
      if (!state.shot) return;
      begin(state, state.level, level);
      emit({ kind: 'again' });
      return;
    case 'shoot': {
      const fruit = level.fruits[state.shot];
      const pull = pullOf(input.x, input.y);
      if (state.phase !== 'aim' || !fruit || !pull) return;
      const { id } = add(state, fruit, launchOf(pull));
      state.shot++;
      state.phase = 'fly';
      state.live = { id, spent: fruit === 'cam', since: -1 };
      emit({ kind: 'shoot', id });
      return;
    }
    case 'trick':
      trick(state, emit);
  }
}

function trick(state: State, emit: Emit) {
  const { live } = state;
  const body = live && state.bodies.find((b) => b.id === live.id);
  // Only a jackfruit still does something once it has hit.
  if (!live || live.spent || !body || (live.since >= 0 && body.kind !== 'mit')) return;
  live.spent = true;
  const { id, kind, x, y } = body;
  emit({ kind: 'trick', id, fruit: kind, x, y });
  const speed = Math.sqrt(body.vx * body.vx + body.vy * body.vy);
  switch (kind as Fruit) {
    case 'ot': {
      const k = 28 / Math.max(1, speed);
      body.vx *= k;
      body.vy *= k;
      return;
    }
    case 'nhan': {
      body.kind = SEED;
      const k = 1 / Math.max(1, speed);
      const [nx, ny] = [-body.vy * k, body.vx * k];
      for (const side of [1, -1])
        add(state, SEED, {
          x: x + nx * side * 0.52,
          y: y + ny * side * 0.52,
          vx: body.vx + nx * side * 3.2,
          vy: body.vy + ny * side * 3.2,
        });
      return;
    }
    case 'sau':
      body.vx *= 0.12;
      body.vy = -25;
      return;
    case 'chuoi':
      // Comes back by itself from here on, in `fly`.
      body.w = 16;
      return;
    case 'mit':
      burst(state, body, BLAST.mit, emit);
  }
}

/** What moves a fruit in the air besides its weight. */
function fly(state: State, level: Level) {
  const { live } = state;
  if (!live || live.since >= 0) return;
  const body = state.bodies.find((b) => b.id === live.id);
  if (!body) return;
  if (level.wind) body.vx += level.wind / TICK_RATE;
  if (body.kind === 'chuoi' && live.spent) {
    body.vx = Math.max(-26, body.vx - RETURN / TICK_RATE);
    body.vy += 6 / TICK_RATE;
    body.w = 16;
  }
}

/** Takes a body out of the world. */
function remove(
  state: State,
  body: Body,
  why: Extract<Event, { kind: 'gone' }>['why'],
  emit: Emit,
) {
  wakeAround(state, body.id);
  state.bodies.splice(state.bodies.indexOf(body), 1);
  const { id, kind, x, y, a, vx, vy } = body;
  emit({ kind: 'gone', id, what: kind, why, x, y, a, vx, vy });
}

/** Something of strength has none left. */
function die(state: State, body: Body, emit: Emit) {
  if (body.kind === 'x') {
    burst(state, body, BLAST.x, emit);
    return;
  }
  if (body.kind === 'g') state.jar = true;
  remove(state, body, 'broken', emit);
}

function burst(state: State, body: Body, reach: number, emit: Emit) {
  const { x, y, kind } = body;
  remove(state, body, 'broken', emit);
  emit({ kind: 'blast', what: kind, x, y, reach });
  const broken: Body[] = [];
  for (const other of state.bodies) {
    const { shape, what, hp } = pieceOf(other.kind);
    const dx = other.x - x;
    const dy = other.y - y;
    const far = Math.max(0.3, Math.sqrt(dx * dx + dy * dy));
    const near = 1 - Math.max(0, far - Math.min(0.5, shape.radius)) / reach;
    if (near <= 0) continue;
    wake(other);
    const speed = (11 * near) / Math.sqrt(Math.max(0.5, shape.mass));
    other.vx += (dx / far) * speed;
    other.vy += (dy / far) * speed + 2.5 * near;
    other.w += (dx > 0 ? -1 : 1) * near * 3;
    if (what === 'fruit') continue;
    if (other.kind === 'x') {
      // Boxes go off one after another.
      if (!state.fuses.some((f) => f.id === other.id)) state.fuses.push({ id: other.id, left: 9 });
      continue;
    }
    other.hp -= 13 * near * near;
    if (other.hp <= 0 && hp > 0) broken.push(other);
  }
  for (const other of broken) if (state.bodies.includes(other)) die(state, other, emit);
}

/** What the pushes of a step did: harm, noise, and the first hit of a fruit. */
function suffer(
  state: State,
  pushes: readonly Push[],
  before: ReadonlyMap<number, [number, number]>,
  emit: Emit,
) {
  const { live } = state;
  const byId = new Map(state.bodies.map((b) => [b.id, b]));
  const harm = (body: Body, other: Body | null, { force, x, y }: Push) => {
    const { tough, stuff, what } = pieceOf(body.kind);
    if (what === 'fruit') return;
    const bite = other && isFruit(other.kind) && stuff ? (BITE[other.kind]?.[stuff] ?? 1) : 1;
    const over = force * bite - tough;
    if (over <= 0) {
      if (force > 0.9)
        emit({ kind: 'hit', id: body.id, what: body.kind, force, hurt: false, x, y });
      return;
    }
    if (body.hp <= 0) return;
    body.hp -= over;
    emit({ kind: 'hit', id: body.id, what: body.kind, force, hurt: true, x, y });
    if (body.hp > 0 || !other || !isFruit(other.kind)) return;
    // What breaks does not stop the fruit: it goes on with most of its speed.
    const was = before.get(other.id);
    if (!was) return;
    const keep = what === 'rat' ? 0.75 : bite > 2 ? 0.7 : 0.42;
    other.vx = was[0] * keep;
    other.vy = was[1] * keep;
  };
  for (const push of pushes) {
    const a = byId.get(push.a) as Body;
    const b = byId.get(push.b) ?? null;
    if (live && live.since < 0 && (a.id === live.id || b?.id === live.id)) {
      live.since = 0;
      if (a.kind === 'mit' || b?.kind === 'mit') state.fuses.push({ id: live.id, left: 45 });
    }
    harm(a, b, push);
    if (b) harm(b, a, push);
    else if (isFruit(a.kind) && push.force > 1)
      emit({
        kind: 'hit',
        id: a.id,
        what: a.kind,
        force: push.force,
        hurt: false,
        x: push.x,
        y: push.y,
      });
  }
  for (const body of [...state.bodies])
    if (body.hp <= 0 && state.bodies.includes(body)) die(state, body, emit);
}

function move(state: State, emit: Emit) {
  const level = levelOf(state);
  fly(state, level);
  for (let i = 0; i < STEPS; i++) {
    const before = new Map<number, [number, number]>();
    for (const b of state.bodies) if (!b.asleep && isFruit(b.kind)) before.set(b.id, [b.vx, b.vy]);
    suffer(state, advance(state, level.ground, shapeOf, H), before, emit);
  }
  for (const body of [...state.bodies]) {
    if (body.y < WATER - 0.2) {
      if (body.kind === 'g') state.jar = true;
      remove(state, body, 'water', emit);
    } else if (body.x < EDGE.left || body.x > EDGE.right) remove(state, body, 'away', emit);
  }
}

/** Fuses and rotting fruit, by the tick. */
function burn(state: State, emit: Emit) {
  for (const fuse of state.fuses) fuse.left--;
  const out = state.fuses.filter((f) => f.left <= 0);
  state.fuses = state.fuses.filter((f) => f.left > 0);
  for (const { id } of out) {
    const body = state.bodies.find((b) => b.id === id);
    if (body) burst(state, body, body.kind === 'x' ? BLAST.x : BLAST.mit, emit);
  }
  for (const it of state.rotting) it.left--;
  for (const { id, left } of state.rotting) {
    const body = state.bodies.find((b) => b.id === id);
    if (body && (left <= 0 || (body.asleep && left < ROT - 60))) remove(state, body, 'rot', emit);
  }
  state.rotting = state.rotting.filter(({ id }) => state.bodies.some((b) => b.id === id));
}

/** Follows the fruit in play until the sling is ready again or the level is over. */
function judge(state: State, level: Level, emit: Emit) {
  const { live } = state;
  for (const b of state.bodies)
    if (isFruit(b.kind) && b.id !== live?.id && !state.rotting.some((r) => r.id === b.id))
      state.rotting.push({ id: b.id, left: ROT });
  if (live) {
    const body = state.bodies.find((b) => b.id === live.id);
    if (live.since >= 0) live.since++;
    if (!body || live.since > RELOAD) {
      if (body) state.rotting.push({ id: body.id, left: ROT - RELOAD });
      state.live = null;
    }
  }
  const rats = ratsLeft(state);
  if (!rats || (!state.live && !level.fruits[state.shot])) {
    state.wait++;
    const still = state.bodies.every((b) => b.asleep);
    if (!rats && state.wait >= WIN_WAIT && (still || state.wait >= WIN_WAIT * 2)) win(state, emit);
    else if (rats && (still || state.wait >= LONGEST_WAIT) && !state.fuses.length) {
      state.phase = 'lost';
      state.lost[state.level] = Math.min(99, (state.lost[state.level] ?? 0) + 1);
      emit({ kind: 'lost' });
    }
  } else if (!state.live && state.phase === 'fly') {
    state.phase = 'aim';
    emit({ kind: 'ready' });
  }
}

function win(state: State, emit: Emit) {
  const { level } = state;
  const thrifty = state.shot <= (ALL[level]?.par ?? 1);
  const seals = SEALS.rats | (thrifty ? SEALS.thrift : 0) | (state.jar ? SEALS.jar : 0);
  const before = state.seals[level] ?? 0;
  state.seals[level] = before | seals;
  state.lost[level] = 0;
  state.phase = 'won';
  emit({ kind: 'won', seals, before });
}

/** A level that is not in the list, for the maker's tools and the staged pictures. */
let staged: Level | null = null;
export function stageLevel(level: Level | null) {
  staged = level;
}
const levelOf = (state: State): Level =>
  state.level < 0 && staged ? staged : levelAt(state.level);

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) act(state, levelOf(state), input, emit);
  if (state.phase === 'won' || state.phase === 'lost') {
    // What is still falling may come to rest; nothing it does counts any more.
    if (state.bodies.some((b) => !b.asleep)) move(state, emit);
    return;
  }
  if (state.phase === 'aim' && !state.fuses.length && state.bodies.every((b) => b.asleep)) return;
  move(state, emit);
  burn(state, emit);
  judge(state, levelOf(state), emit);
}

/** Whether a fruit has a trick a tap can still set off. */
export const canTrick = (state: State): boolean => {
  const { live } = state;
  const body = live && state.bodies.find((b) => b.id === live.id);
  return !!body && !live.spent && (live.since < 0 || body.kind === 'mit');
};
