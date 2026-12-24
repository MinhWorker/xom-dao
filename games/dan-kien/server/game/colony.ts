/** The ants: out of the nest, along the trails, at the food and home again. */
import { KINDS, NEST } from './content.js';
import { free, zoneOf } from './house.js';
import {
  BACK,
  DOWN,
  type Emit,
  FIGHT,
  HAUL,
  type Morsel,
  OUT,
  type Squad,
  type State,
  type Trail,
} from './model.js';
import {
  doorAt,
  headcount,
  level,
  might,
  soldiersOf,
  speed,
  strength,
  sweetness,
  trailsOf,
  workersOf,
  worth,
} from './nest.js';
import { route, trailFrom, walkOf } from './path.js';
import { COLONY, HAUL as LIFT, SCOUTS, TRAILS } from './tuning.js';

const sleeper = (): Squad => ({ t: 0, s: 0, m: OUT, c: -1, v: 0, f: 0, w: 0 });

/** Gives the colony as many squads as its ants fill. */
export function muster(state: State) {
  for (const [squads, ants, most] of [
    [state.workers, workersOf(state), COLONY.workers],
    [state.soldiers, soldiersOf(state), COLONY.soldiers],
  ] as const) {
    while (squads.length < Math.min(ants, most)) squads.push(sleeper());
  }
}

export function earn(state: State, food: number) {
  state.food += food;
  state.run += food;
  state.took += food;
}

const live = (state: State) => state.trails.filter(({ gone }) => !gone);

/** Whether ants on this trail come upon that food. */
export function reaches(trail: Trail, x: number, y: number, r = 0) {
  const walk = walkOf(trail.pts);
  const { far, s } = walk.near(x, y);
  return far < r + (s > walk.length - 30 ? COLONY.sniff : COLONY.reach);
}

const wide = (m: Morsel) => (m.weight > 0 ? 18 : 0);

/** Puts a trail down, in the place of an older one if there are too many. */
export function open(state: State, pts: number[], scout: boolean, emit: Emit) {
  const now = live(state);
  if (now.length >= trailsOf(state)) {
    const old = now.reduce((a, b) => {
      const rank = (t: Trail) => (t.scout ? 1000 : 0) + t.idle * 10 - (t.focus ? 500 : 0);
      return rank(b) > rank(a) ? b : a;
    });
    old.gone = true;
  }
  const trail: Trail = {
    id: state.next++,
    pts,
    scout,
    focus: false,
    idle: 0,
    gone: false,
  };
  state.trails.push(trail);
  emit({ kind: 'trail', id: trail.id, scout });
}

/** The food of most worth for its way that no trail leads to yet. */
export function choose(state: State, most: number) {
  let best: Morsel | null = null;
  let top = 0;
  for (const m of state.morsels) {
    if (m.t || m.weight > most || !free(state, m)) continue;
    if (state.trails.some((trail) => !trail.gone && reaches(trail, m.x, m.y, wide(m)))) continue;
    if (state.foes.some((f) => Math.abs(f.x - m.x) < 90 && Math.abs(f.y - m.y) < 90)) continue;
    const dx = m.x - NEST.x;
    const dy = m.y - NEST.y;
    const whole = m.weight > 0;
    const food = worth(state, m.kind) * (whole ? 1 : m.left * strength(state));
    const rate = food / (whole ? 2 : 1) / (300 + Math.sqrt(dx * dx + dy * dy));
    if (rate > top) {
      top = rate;
      best = m;
    }
  }
  return best;
}

function scoutStep(state: State, dt: number, emit: Emit) {
  const rank = level(state, 'trinhsat');
  if (!rank) return;
  state.scoutIn -= dt;
  if (state.scoutIn > 0) return;
  state.scoutIn = SCOUTS[Math.min(rank, SCOUTS.length - 1)] as number;
  const now = live(state);
  if (now.length >= trailsOf(state) || now.filter(({ scout }) => scout).length >= rank) return;
  const goal = choose(state, might(state) * 0.7);
  if (!goal) return;
  const pts = trailFrom(state.zone, route(state.zone, NEST.x, NEST.y, goal.x, goal.y), []);
  if (pts) open(state, pts, true, emit);
}

function trailStep(state: State, dt: number) {
  // What the whole colony could not lift, or fight without soldiers, keeps no trail alive.
  const all = might(state);
  const hope = (m: Morsel) => m.weight <= all && free(state, m);
  for (const trail of state.trails) {
    if (trail.gone) continue;
    const busy =
      state.morsels.some(
        (m) => m.t === trail.id || (hope(m) && reaches(trail, m.x, m.y, wide(m))),
      ) ||
      (state.soldiers.length > 0 && state.foes.some((f) => reaches(trail, f.x, f.y, 40))) ||
      (state.honey !== null && reaches(trail, state.honey.x, state.honey.y));
    trail.idle = busy ? 0 : trail.idle + dt;
    if (trail.idle > TRAILS.fades) trail.gone = true;
  }
  const used = new Set([...state.workers, ...state.soldiers].map(({ t }) => t));
  for (const { t } of state.morsels) used.add(t);
  state.trails = state.trails.filter(({ id, gone }) => !gone || used.has(id));
}

/** The trail the next squad out takes: the one with the fewest for what it needs. */
function next(state: State, squads: Squad[], major: boolean): Trail | null {
  let best: Trail | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const trail of live(state)) {
    if (trail.idle > 0.5) continue;
    let want = trail.focus ? 4 : 1;
    if (major) {
      if (state.foes.some((f) => reaches(trail, f.x, f.y, 60))) want *= 6;
      else if (state.morsels.some((m) => m.weight > 0 && reaches(trail, m.x, m.y, wide(m))))
        want *= 3;
      else want *= 0.4;
    }
    const on = squads.reduce((sum, { t }) => sum + (t === trail.id ? 1 : 0), 0);
    const load = (on + 1) / want;
    if (load < least) {
      least = load;
      best = trail;
    }
  }
  return best;
}

function doorStep(state: State, dt: number) {
  const pace = doorAt(level(state, 'cua')) * (state.rally > 0 ? 2 : 1);
  state.door = Math.min(3, state.door + pace * dt);
  // Soldiers and workers take turns while both wait.
  for (let turn = 0; turn < 6 && state.door >= 1; turn++) {
    const major = turn % 2 === 1;
    const squads = major ? state.soldiers : state.workers;
    const squad = squads.find(({ t, w }) => !t && w <= 0);
    const trail = squad && next(state, squads, major);
    if (!trail) continue;
    Object.assign(squad, sleeper(), { t: trail.id });
    state.door--;
  }
}

const near = (ax: number, ay: number, bx: number, by: number, r: number) =>
  (ax - bx) * (ax - bx) + (ay - by) * (ay - by) < r * r;

/** Whether there are bits to fetch by this trail: better than tugging at what will not move. */
const crumbs = (state: State, trail: Trail) =>
  state.morsels.some((m) => m.weight <= 0 && reaches(trail, m.x, m.y));

/** Moves one squad on. */
function walk(state: State, squad: Squad, major: boolean, ants: number, dt: number, emit: Emit) {
  if (squad.m === DOWN) {
    squad.w -= dt;
    if (squad.w <= 0) Object.assign(squad, sleeper());
    return;
  }
  if (squad.w > 0) squad.w -= dt;
  if (!squad.t || squad.w > 0) return;
  const trail = state.trails.find(({ id }) => id === squad.t);
  if (!trail) {
    Object.assign(squad, sleeper());
    return;
  }
  const line = walkOf(trail.pts);
  const pace = speed(state) * (trail.scout ? COLONY.scout : 1) * dt;
  if (squad.m === HAUL) {
    const m = state.morsels.find(({ id }) => id === squad.f);
    if (m && !(trail.gone && !m.t)) return;
    squad.m = trail.gone ? BACK : OUT;
    squad.f = 0;
  }
  if (squad.m === FIGHT) {
    const { x, y } = line.at(squad.s);
    if (!trail.gone && state.foes.some((f) => near(f.x, f.y, x, y, 84))) return;
    squad.m = OUT;
  }
  if (trail.gone && squad.m === OUT) squad.m = BACK;
  if (squad.m === OUT) squad.s = Math.min(line.length, squad.s + pace);
  else squad.s -= pace * (squad.c >= 0 ? COLONY.loaded : 1);
  if (squad.s <= 0) {
    if (squad.v > 0) {
      const food = squad.v * sweetness(state);
      earn(state, food);
      emit({ kind: 'bring', food });
    }
    Object.assign(squad, sleeper());
    return;
  }
  if (squad.c >= 0) return;
  const { x, y } = line.at(squad.s);
  if (major && state.foes.some((f) => near(f.x, f.y, x, y, 80))) {
    squad.m = FIGHT;
    return;
  }
  const sniff = squad.s > line.length - 30 ? COLONY.sniff : COLONY.reach;
  for (const m of state.morsels) {
    if (m.weight > 0) {
      if (!near(m.x, m.y, x, y, sniff + wide(m)) || !free(state, m)) continue;
      if (m.crew >= m.weight * COLONY.hands || (trail.gone && !m.t)) continue;
      if (m.weight > might(state) && crumbs(state, trail)) continue;
      squad.m = HAUL;
      squad.f = m.id;
      m.crew += ants * strength(state) * (major ? COLONY.major : 1);
      return;
    }
    if (major || m.left <= 0 || !near(m.x, m.y, x, y, sniff)) continue;
    m.left--;
    squad.c = KINDS.indexOf(m.kind);
    squad.v = worth(state, m.kind) * ants * strength(state);
    squad.m = BACK;
    squad.w = COLONY.grab;
    emit({ kind: 'grab', x: m.x, y: m.y, food: m.kind });
    return;
  }
  if (squad.m === OUT && squad.s >= line.length) {
    squad.m = BACK;
    squad.w = 0.4;
  }
}

/** The food carried whole: ants gather, lift it and take it home along their trail. */
function haulStep(state: State, dt: number, emit: Emit) {
  const strong = strength(state);
  const minors = workersOf(state);
  const majors = soldiersOf(state);
  for (const m of state.morsels) {
    if (m.weight <= 0) continue;
    const hands = new Map<number, number>();
    m.crew = 0;
    const count = (squads: Squad[], ants: number, each: number) => {
      for (const [i, squad] of squads.entries()) {
        if (squad.f !== m.id || squad.m !== HAUL) continue;
        const force = headcount(ants, squads.length, i) * each;
        m.crew += force;
        hands.set(squad.t, (hands.get(squad.t) ?? 0) + force);
      }
    };
    count(state.workers, minors, strong);
    count(state.soldiers, majors, strong * COLONY.major);
    if (!m.crew) continue;
    if (!m.t) {
      if (m.crew < m.weight) {
        const { weight } = m;
        const full = m.left || weight;
        // `left` keeps what it weighed when whole.
        m.left = full;
        m.weight = Math.max(full * LIFT.least, weight - m.crew * LIFT.gnaw * dt);
        continue;
      }
      const [trail] = [...hands].reduce((a, b) => (b[1] > a[1] ? b : a));
      const line = state.trails.find(({ id }) => id === trail);
      if (!line) continue;
      m.t = trail;
      m.s = walkOf(line.pts).near(m.x, m.y).s;
      emit({ kind: 'lift', id: m.id });
    }
    if (m.crew < m.weight * LIFT.keep) continue;
    const line = state.trails.find(({ id }) => id === m.t);
    if (!line) {
      m.t = 0;
      continue;
    }
    const ease = Math.min(LIFT.top, LIFT.slow + LIFT.gain * (m.crew / m.weight - 1));
    const pace = speed(state) * Math.max(0.12, ease) * dt;
    m.s -= pace;
    const to = walkOf(line.pts).at(Math.max(0, m.s));
    // It swings onto the trail from where it lay.
    const dx = to.x - m.x;
    const dy = to.y - m.y;
    const away = Math.sqrt(dx * dx + dy * dy);
    const step = Math.min(away, pace * 1.6);
    if (away > 0) {
      m.x += (dx / away) * step;
      m.y += (dy / away) * step;
    }
    for (const squads of [state.workers, state.soldiers])
      for (const squad of squads) if (squad.f === m.id) squad.s = Math.max(1, m.s);
    if (m.s <= 0) home(state, m, emit);
  }
  state.morsels = state.morsels.filter((m) => (m.weight > 0 ? m.s >= 0 : m.left > 0));
}

function home(state: State, m: Morsel, emit: Emit) {
  const food = worth(state, m.kind) * sweetness(state);
  earn(state, food);
  const fresh = !state.book[m.kind];
  state.book[m.kind] = (state.book[m.kind] ?? 0) + 1;
  state.points += (state.zone + 1) * state.house * (m.trophy >= 0 ? 10 : 1);
  m.s = -1;
  for (const squads of [state.workers, state.soldiers])
    for (const squad of squads) if (squad.f === m.id) Object.assign(squad, sleeper());
  emit({ kind: 'hauled', food: m.kind, worth: food, fresh, trophy: m.trophy >= 0 });
  if (m.trophy < 0) return;
  const { zone } = state;
  const { trophies, last } = zoneOf(state);
  const won = (state.won[zone] ?? 0) | (1 << m.trophy);
  state.won[zone] = won;
  if (won !== (1 << trophies.length) - 1 + (last ? 128 : 0)) return;
  if (last) emit({ kind: 'feast' });
  if (state.open === zone + 1 && state.open < state.won.length) {
    state.open++;
    emit({ kind: 'open', zone: zone + 1 });
  }
}

export function colonyStep(state: State, dt: number, emit: Emit) {
  trailStep(state, dt);
  scoutStep(state, dt, emit);
  doorStep(state, dt);
  const minors = workersOf(state);
  const majors = soldiersOf(state);
  for (const [i, squad] of state.workers.entries())
    walk(state, squad, false, headcount(minors, state.workers.length, i), dt, emit);
  for (const [i, squad] of state.soldiers.entries())
    walk(state, squad, true, headcount(majors, state.soldiers.length, i), dt, emit);
  haulStep(state, dt, emit);
}
