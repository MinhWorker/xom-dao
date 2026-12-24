/** What the house does by itself: food falls, feet come down, honey drips and enemies call. */
import { random } from '@xomdao/solo';
import { FOES, foodOf, type Kind, MAP, NEST, ZONES, type Zone } from './content.js';
import { DOWN, type Emit, type Foe, type Morsel, type Squad, type State } from './model.js';
import {
  headcount,
  might,
  perk,
  soldiersOf,
  strength,
  toughness,
  weightOf,
  workersOf,
} from './nest.js';
import { blocked, walkOf } from './path.js';
import { COLONY, FALLS, FOE, HONEY, STOMP } from './tuning.js';

export const zoneOf = (state: State) => ZONES[state.zone] as Zone;

const between = (state: State, [from, to]: readonly [number, number]) =>
  from + (to - from) * random(state);

const apart = (ax: number, ay: number, bx: number, by: number) =>
  Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

const reachOf = (kind: Kind) => {
  const food = foodOf(kind);
  return 'r' in food ? food.r : 26;
};

/** An empty spot for something of radius `r`. */
function spot(state: State, r: number): { x: number; y: number } | null {
  for (let i = 0; i < 24; i++) {
    const x = 190 + random(state) * (MAP.w - 190 - 50);
    const y = 56 + random(state) * (MAP.h - 112);
    if (apart(x, y, NEST.x, NEST.y) < 170 || blocked(state.zone, x, y, r + 8)) continue;
    // The place's name covers this corner of the window.
    if (x > MAP.w - 290 && y < 110) continue;
    if (state.morsels.some((m) => apart(m.x, m.y, x, y) < r + reachOf(m.kind) + 16)) continue;
    return { x: Math.round(x), y: Math.round(y) };
  }
  return null;
}

export function lay(state: State, kind: Kind, x: number, y: number, trophy = -1): Morsel {
  const food = foodOf(kind);
  // A squad takes one bit: more squads find bigger heaps.
  const more = 0.6 + state.workers.length / 32;
  const bits = 'bits' in food ? Math.round(food.bits * more * (0.8 + 0.4 * random(state))) : 0;
  const morsel: Morsel = {
    id: state.next++,
    kind,
    x,
    y,
    left: bits,
    of: bits,
    weight: weightOf(state, kind),
    crew: 0,
    t: 0,
    s: 0,
    trophy,
  };
  state.morsels.push(morsel);
  return morsel;
}

/** Something new to eat, not heavier than the colony can hope to lift. */
export function fall(state: State, emit?: Emit) {
  const small = state.morsels.filter((m) => m.trophy < 0);
  if (small.length >= FALLS.most) return;
  const wholes = small.filter((m) => m.weight > 0).length;
  const most = might(state) * 1.15;
  const list = zoneOf(state).falls.filter(
    ([kind]) =>
      !('weight' in foodOf(kind)) || (wholes < FALLS.wholes && weightOf(state, kind) <= most),
  );
  let roll = random(state) * list.reduce((sum, [, n]) => sum + n, 0);
  for (const [kind, n] of list) {
    roll -= n;
    if (roll >= 0) continue;
    const at = spot(state, reachOf(kind));
    if (!at) return;
    lay(state, kind, at.x, at.y);
    emit?.({ kind: 'fall', ...at });
    return;
  }
}

/** The trophies of this place that are still to be had. */
export function layTrophies(state: State) {
  const { trophies, last } = zoneOf(state);
  const won = state.won[state.zone] ?? 0;
  if (last && !(won & 128)) lay(state, last.kind, last.x, last.y, 7);
  for (const [i, { kind, x, y }] of trophies.entries())
    if (!(won & (1 << i))) lay(state, kind, x, y, i);
}

/** Whether the last trophy may be lifted: only when nothing lies on it any more. */
export const free = (state: State, m: Morsel) =>
  m.trophy !== 7 || !state.morsels.some((o) => o.trophy >= 0 && o.trophy < 7);

/** Knocks a squad out; what it carried is lost. */
function down(squad: Squad, seconds: number) {
  squad.m = DOWN;
  squad.w = seconds;
  squad.f = 0;
  squad.c = -1;
  squad.v = 0;
}

/** Knocks out all squads near a spot and returns how many ants that is. */
function knock(state: State, x: number, y: number, r: number, seconds: number) {
  let hit = 0;
  for (const [squads, ants] of [
    [state.workers, workersOf(state)],
    [state.soldiers, soldiersOf(state)],
  ] as const) {
    for (const [i, squad] of squads.entries()) {
      const at = where(state, squad.t, squad.s, squad.f);
      if (!squad.t || squad.m === DOWN || !at || apart(at.x, at.y, x, y) > r) continue;
      hit += headcount(ants, squads.length, i);
      down(squad, seconds);
    }
  }
  return hit;
}

/** Where a squad is: on its trail, or at the food it hauls. */
export function where(state: State, trail: number, s: number, food: number) {
  if (food) {
    const m = state.morsels.find(({ id }) => id === food);
    if (m) return m;
  }
  const on = state.trails.find(({ id }) => id === trail);
  return on ? walkOf(on.pts).at(s) : null;
}

export function alarm(state: State, x: number, y: number, emit: Emit) {
  const { stomp } = state;
  if (!stomp || stomp.alarm || apart(x, y, stomp.x, stomp.y) > STOMP.r + 40) return;
  stomp.alarm = true;
  emit({ kind: 'alarm' });
}

function stompStep(state: State, dt: number, emit: Emit) {
  const { stomp } = state;
  if (stomp) {
    stomp.t -= dt;
    if (stomp.t > 0) return;
    const { x, y } = stomp;
    const stun = STOMP.stun / (1 + 0.5 * perk(state, 'vo'));
    const hit = stomp.alarm ? 0 : knock(state, x, y, STOMP.r, stun);
    // Whoever walked by has dropped something, and calm ants find more of it.
    const [bits] = zoneOf(state).falls[0] ?? ['com'];
    const heaps = stomp.alarm ? 1 + STOMP.crumbs : 1;
    for (let i = 0; i < heaps; i++) {
      const at = { x: Math.round(x + (i - (heaps - 1) / 2) * 74), y: Math.round(y + (i % 2) * 40) };
      if (at.x < 150 || at.x > MAP.w - 30 || at.y < 30 || at.y > MAP.h - 30) continue;
      if (!blocked(state.zone, at.x, at.y, 20) && state.morsels.length < 22)
        lay(state, bits, at.x, at.y);
    }
    emit({ kind: 'stomp', x, y, hit, alarm: stomp.alarm });
    state.stomp = null;
    state.stompIn = between(state, STOMP.every);
    return;
  }
  if (!zoneOf(state).stomp) return;
  state.stompIn -= dt;
  if (state.stompIn > 0) return;
  const out = [...state.workers, ...state.soldiers].filter(({ t, m }) => t && m !== DOWN);
  const target = out[Math.floor(random(state) * out.length)];
  const at = target && where(state, target.t, target.s, target.f);
  if (!at || apart(at.x, at.y, NEST.x, NEST.y) < 190) {
    state.stompIn = 1;
    return;
  }
  state.stomp = { x: Math.round(at.x), y: Math.round(at.y), t: STOMP.warn, alarm: false };
  emit({ kind: 'shadow' });
}

function honeyStep(state: State, dt: number, emit: Emit) {
  state.sweet = Math.max(0, state.sweet - dt);
  if (state.honey) {
    const { x, y } = state.honey;
    state.honey.t -= dt;
    const found = [...state.workers, ...state.soldiers].some((squad) => {
      if (!squad.t || squad.m === DOWN) return false;
      const at = where(state, squad.t, squad.s, 0);
      return at && apart(at.x, at.y, x, y) < 46;
    });
    if (found) {
      state.sweet = HONEY.frenzy + 4 * perk(state, 'mat');
      state.honey = null;
      emit({ kind: 'sweet', x, y });
    } else if (state.honey.t <= 0) state.honey = null;
    if (!state.honey) state.honeyIn = between(state, HONEY.every) / (1 + 0.3 * perk(state, 'mat'));
    return;
  }
  state.honeyIn -= dt;
  if (state.honeyIn > 0) return;
  const at = spot(state, 30);
  if (!at) return;
  state.honey = { ...at, t: HONEY.stays };
  emit({ kind: 'honey' });
}

/** The nearest heap worth stealing. */
function prey(state: State, foe: Foe) {
  let best: Morsel | null = null;
  for (const m of state.morsels) {
    if (m.left <= 0 || apart(m.x, m.y, NEST.x, NEST.y) < 260) continue;
    if (!best || apart(m.x, m.y, foe.x, foe.y) < apart(best.x, best.y, foe.x, foe.y)) best = m;
  }
  return best;
}

function arrive(state: State, from: number, emit: Emit) {
  const place = zoneOf(state).foes[from];
  if (!place) return;
  const { kind, x, y } = place;
  const max = FOES[kind].hp * toughness(state);
  const foe: Foe = {
    id: state.next++,
    kind,
    from,
    x,
    y,
    hp: max,
    max,
    w: FOES[kind].bite,
    stay: FOE.stay,
    tx: x,
    ty: y,
    loot: 0,
  };
  if (FOES[kind].way === 'hunt') {
    const out = state.workers.filter(({ t, s }) => t && s > 200);
    const target = out[Math.floor(random(state) * out.length)];
    const at = target && where(state, target.t, target.s, target.f);
    if (!at) {
      state.foeIn[from] = 5;
      return;
    }
    foe.tx = at.x;
    foe.ty = at.y;
  }
  state.foes.push(foe);
  emit({ kind: 'foe', foe: kind });
}

function foesStep(state: State, dt: number, emit: Emit) {
  for (const [i] of zoneOf(state).foes.entries()) {
    if (state.foes.some(({ from }) => from === i)) continue;
    state.foeIn[i] = (state.foeIn[i] ?? FOE.first) - dt;
    if ((state.foeIn[i] as number) <= 0) arrive(state, i, emit);
  }
  if (!state.foes.length) return;
  const home = zoneOf(state).foes;
  const majors = soldiersOf(state);
  const minors = workersOf(state);
  const strong = strength(state) * COLONY.major;
  state.foes = state.foes.filter((foe) => {
    const about = FOES[foe.kind];
    const away = apart(foe.x, foe.y, foe.tx, foe.ty);
    if (away > 3) {
      const step = Math.min(away, about.speed * dt * (foe.stay <= 0 ? 1.8 : 1));
      foe.x += ((foe.tx - foe.x) / away) * step;
      foe.y += ((foe.ty - foe.y) / away) * step;
    }
    // Bites on: the ants around it, soldiers half the time saved by their armour.
    const near: { squad: Squad; major: boolean }[] = [];
    let force = 0;
    for (const squads of [state.soldiers, state.workers]) {
      const major = squads === state.soldiers;
      const ants = major ? majors : minors;
      for (const [i, squad] of squads.entries()) {
        if (!squad.t || squad.m === DOWN) continue;
        const at = where(state, squad.t, squad.s, squad.f);
        if (!at || apart(at.x, at.y, foe.x, foe.y) > about.range) continue;
        near.push({ squad, major });
        if (major) force += headcount(ants, squads.length, i) * strong;
      }
    }
    foe.hp -= force * dt;
    if (!force) foe.hp = Math.min(foe.max, foe.hp + foe.max * FOE.mend * dt);
    if (foe.hp <= 0) {
      emit({ kind: 'beaten', x: foe.x, y: foe.y, foe: foe.kind });
      const x = Math.max(150, Math.min(MAP.w - 50, Math.round(foe.x)));
      const y = Math.max(50, Math.min(MAP.h - 50, Math.round(foe.y)));
      lay(state, about.drops, x, y);
      state.foeIn[foe.from] = between(state, FOE.again) * 1.4;
      return false;
    }
    foe.w -= dt;
    if (foe.w <= 0 && foe.stay > 0) {
      foe.w = about.bite;
      const prize = near[Math.floor(random(state) * near.length)];
      if (prize && (!prize.major || random(state) < 0.5)) {
        down(prize.squad, FOE.gone / (1 + 0.5 * perk(state, 'vo')));
        emit({ kind: 'bite', x: foe.x, y: foe.y, foe: foe.kind });
      }
      if (about.way === 'raid' && foe.loot < 12) {
        const heap = prey(state, foe);
        if (heap && apart(heap.x, heap.y, foe.x, foe.y) < 40) {
          heap.left--;
          foe.loot++;
        } else if (heap) {
          foe.tx = heap.x;
          foe.ty = heap.y;
        }
      }
    }
    if (about.way === 'sit') return true;
    const den = home[foe.from] ?? foe;
    if (foe.stay > 0 && away <= 3) foe.stay -= dt;
    if (foe.loot >= 12) foe.stay = 0;
    if (foe.stay <= 0) {
      foe.tx = den.x;
      foe.ty = den.y;
      if (apart(foe.x, foe.y, den.x, den.y) < 6) {
        state.foeIn[foe.from] = between(state, FOE.again);
        return false;
      }
    }
    return true;
  });
}

export function houseStep(state: State, dt: number, emit: Emit) {
  state.fallIn -= dt;
  if (state.fallIn <= 0) {
    state.fallIn = FALLS.every * (0.7 + 0.6 * random(state));
    fall(state, emit);
  }
  foesStep(state, dt, emit);
  stompStep(state, dt, emit);
  honeyStep(state, dt, emit);
}
