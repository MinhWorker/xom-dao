/** A tick on the water: the boat, what it sucks in, the raft, the small boats and what comes back. */
import { cos, random, sin } from '@xomdao/solo';
import { around, type Layout, layoutOf, richness } from './bays.js';
import { BAYS, DIRT, HULLS, RETURNS, SPAN, TRASH } from './content.js';
import {
  burnOf,
  cleanOf,
  crewHold,
  crewSize,
  crewSpeed,
  holdOf,
  hullOf,
  perk,
  priceOf,
  pullOf,
  reachOf,
  seaOf,
  speedOf,
  swirlSeconds,
  tankOf,
  weigh,
} from './economy.js';
import { type Emit, type Ending, FULL, type Sea, type State, TICK_RATE } from './model.js';
import { CAN, DRAG, FLEET, FRIEND, OPENS, PAY, RAFT, SWIRL, TIDE, TRIP, WORK } from './tuning.js';

const DT = 1 / TICK_RATE;
/** Where nets begin in `State.work`. */
export const NET = 100;

export const isGone = (sea: Sea, i: number): boolean =>
  sea.done || (((sea.gone[Math.floor(i / 30)] ?? 0) >> (i % 30)) & 1) === 1;

export const sizeOf = (layout: Layout, i: number): number => TRASH[layout.kind[i] ?? 0]?.size ?? 0;

export function newSea(bay: number): Sea {
  const { n } = layoutOf(bay);
  return {
    gone: Array(Math.ceil(n / 30)).fill(0),
    left: n,
    ...{ dirt: 0, back: 0, finds: 0, nets: 0 },
    ...{ letter: false, done: false },
  };
}

const apart = (ax: number, ay: number, bx: number, by: number) =>
  Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);

/** Marks a piece as taken, and sees what that brings back. */
export function take(state: State, i: number, by = -1, emit: Emit = () => {}): number {
  const sea = seaOf(state);
  const layout = layoutOf(state.bay);
  const word = Math.floor(i / 30);
  sea.gone[word] = (sea.gone[word] ?? 0) | (1 << (i % 30));
  sea.left--;
  sea.dirt += DIRT[sizeOf(layout, i)] ?? 1;
  const kg = weigh(state.bay, i);
  state.kg += kg;
  state.trip.kg += kg;
  emit({ kind: 'take', i, by });
  return kg;
}

function earn(state: State, cash: number) {
  state.cash += cash;
  state.trip.cash += cash;
}

function sell(state: State, kg: number, by: number, emit: Emit) {
  const cash = kg * priceOf(state);
  earn(state, cash);
  emit({ kind: 'sell', kg, cash, by });
}

/** What the whole bay is worth by weight, for what is paid as a share of it. */
const worth = (state: State) => layoutOf(state.bay).kg * richness(state.bay);

function drive(state: State, layout: Layout, emit: Emit) {
  const { boat } = state;
  const { r } = hullOf(state);
  const push = Math.max(FULL, Math.sqrt(boat.px ** 2 + boat.py ** 2));
  const { flow, spin = 0 } = layout.bay;
  const sea = seaOf(state);
  // What is too large to take is no wall, but it is slow to push through.
  let stuck = -1;
  if (!sea.done && state.hull < SPAN.length - 1)
    around(state.bay, boat.x, boat.y, r + 7, (i) => {
      const size = sizeOf(layout, i);
      if (stuck >= 0 || size <= state.hull || isGone(sea, i)) return;
      const far = apart(layout.x[i] ?? 0, layout.y[i] ?? 0, boat.x, boat.y);
      if (far < r * 0.7 + (SPAN[size] ?? 1) * 0.38) stuck = i;
    });
  if (stuck >= 0 && stuck !== boat.stuck) {
    const speed = Math.sqrt(boat.vx ** 2 + boat.vy ** 2) / speedOf(state);
    if (speed > 0.3) emit({ kind: 'bump', x: boat.x, y: boat.y, speed, i: stuck });
  }
  boat.stuck = stuck;
  const held = state.work >= 0 ? 0.3 : 1;
  const speed = speedOf(state) * (stuck >= 0 ? 0.45 : 1) * held;
  const ease = DT / DRAG;
  boat.vx += ((boat.px / push) * speed - boat.vx) * ease;
  boat.vy += ((boat.py / push) * speed - boat.vy) * ease;
  let x = boat.x + boat.vx * DT;
  let y = boat.y + boat.vy * DT;
  // At work on something the boat is made fast to it.
  const adrift = state.work < 0;
  if (flow && adrift) {
    x += flow[0] * DT;
    y += flow[1] * DT;
  }
  if (spin && adrift) {
    x += (-boat.y / layout.r) * spin * DT;
    y += (boat.x / layout.r) * spin * DT;
  }
  let hit = false;
  const pushOut = (ox: number, oy: number, room: number) => {
    const far = apart(x, y, ox, oy);
    if (far >= room || far === 0) return;
    x = ox + ((x - ox) / far) * room;
    y = oy + ((y - oy) / far) * room;
    hit = true;
  };
  for (const rock of layout.rocks) pushOut(rock.x, rock.y, rock.r + r * 0.8);
  pushOut(layout.raft.x, layout.raft.y, RAFT.r * 0.8 + r * 0.8);
  const far = Math.sqrt(x * x + y * y);
  if (far > layout.r - r) {
    x *= (layout.r - r) / far;
    y *= (layout.r - r) / far;
  }
  if (hit) {
    // Whatever way is barred is lost, so that the boat slides along.
    const vx = (x - boat.x) * TICK_RATE;
    const vy = (y - boat.y) * TICK_RATE;
    const lost = apart(vx, vy, boat.vx, boat.vy);
    if (lost > speed * 0.45) emit({ kind: 'bump', x, y, speed: lost / speed, i: -1 });
    boat.vx = vx;
    boat.vy = vy;
  }
  boat.x = x;
  boat.y = y;
}

function suck(state: State, layout: Layout, emit: Emit) {
  const sea = seaOf(state);
  const pull = pullOf(state);
  const cap = holdOf(state);
  const { boat } = state;
  if (sea.done) return;
  if (state.hold >= cap && state.swirl <= 0) {
    state.bank = 0;
    return;
  }
  const reach = reachOf(state);
  const near: [i: number, rank: number][] = [];
  around(state.bay, boat.x, boat.y, reach + 6, (i) => {
    const size = sizeOf(layout, i);
    if (size > state.hull || isGone(sea, i)) return;
    const far = apart(layout.x[i] ?? 0, layout.y[i] ?? 0, boat.x, boat.y);
    if (far < reach + (SPAN[size] ?? 1) * 0.3) near.push([i, size * 100 + far]);
  });
  state.bank += pull * DT;
  if (!near.length) {
    state.bank = Math.min(state.bank, pull * 0.12);
    return;
  }
  near.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [i] of near) {
    const kg = weigh(state.bay, i);
    if (state.bank < kg) break;
    state.bank -= kg;
    take(state, i, -1, emit);
    state.hold += kg;
    if (state.swirl <= 0) {
      const before = state.charge;
      state.charge = Math.min(1, before + (kg / (cap * SWIRL.holds)) * perk(state, 'swirl'));
      if (before < 1 && state.charge >= 1) emit({ kind: 'ready' });
      if (state.hold >= cap) {
        emit({ kind: 'full' });
        break;
      }
    }
  }
}

/** The last letter asks to come back to the raft. */
export const isAwaited = (state: State): boolean =>
  !state.met && (state.seas[BAYS.length - 1]?.letter ?? false);

function unload(state: State, layout: Layout, emit: Emit) {
  const { boat, hold } = state;
  const awaited = isAwaited(state);
  if (hold <= 0 && !awaited) return;
  const room = RAFT.r + RAFT.reach + hullOf(state).r;
  if (apart(boat.x, boat.y, layout.raft.x, layout.raft.y) > room) return;
  if (awaited) {
    state.met = true;
    emit({ kind: 'meet' });
  }
  if (hold <= 0) return;
  if (state.tick % 3) return;
  const kg = Math.min(hold, Math.max(1, (Math.max(hold, holdOf(state)) * 0.1) / RAFT.seconds));
  state.hold = hold - kg < 0.01 ? 0 : hold - kg;
  sell(state, kg, -1, emit);
}

/** Pulling a find up from the bed, cutting a net, picking up the letter. */
function work(state: State, layout: Layout, emit: Emit) {
  const sea = seaOf(state);
  const { boat } = state;
  const near = hullOf(state).r * 1.6 + WORK.near;
  if (layout.letter && !sea.letter) {
    const { x, y } = layout.letter;
    const reach = Math.max(near, reachOf(state) * 0.8);
    if (apart(boat.x, boat.y, x, y) < reach && clearAt(state, x, y)) {
      sea.letter = true;
      emit({ kind: 'letter', letter: state.bay });
    }
  }
  let at = -1;
  layout.finds.forEach(({ x, y }, i) => {
    if ((sea.finds >> i) & 1 || apart(boat.x, boat.y, x, y) > near) return;
    if (clearAt(state, x, y)) at = i;
  });
  layout.nets.forEach(({ x, y }, i) => {
    if (!((sea.nets >> i) & 1) && apart(boat.x, boat.y, x, y) < near + 1) at = NET + i;
  });
  if (at !== state.work) {
    state.work = at;
    state.worked = 0;
  }
  if (at < 0) return;
  state.worked++;
  const net = at >= NET;
  if (state.worked < (net ? WORK.net : WORK.find) * TICK_RATE) return;
  const spot = net ? layout.nets[at - NET] : layout.finds[at];
  if (!spot) return;
  const cash = worth(state) * priceOf(state) * (net ? PAY.net : PAY.find);
  earn(state, cash);
  if (net) {
    sea.nets |= 1 << (at - NET);
    state.friend = FRIEND.seconds * TICK_RATE;
    emit({ kind: 'freed', x: spot.x, y: spot.y, cash });
  } else {
    sea.finds |= 1 << at;
    emit({ kind: 'find', find: state.bay * 4 + at, x: spot.x, y: spot.y, cash });
  }
  state.work = -1;
  state.worked = 0;
}

/** Nothing floats over a place of the bed any more, so what lies there can be seen. */
export function clearAt(state: State, x: number, y: number): boolean {
  const sea = seaOf(state);
  if (sea.done) return true;
  const layout = layoutOf(state.bay);
  let clear = true;
  around(state.bay, x, y, WORK.clear + 5, (i) => {
    if (!clear || isGone(sea, i)) return;
    const span = SPAN[sizeOf(layout, i)] ?? 1;
    if (apart(layout.x[i] ?? 0, layout.y[i] ?? 0, x, y) < WORK.clear + span * 0.3) clear = false;
  });
  return clear;
}

/** The nearest piece worth a small boat's way; the larger the better. */
function choose(state: State, layout: Layout, x: number, y: number): number {
  const sea = seaOf(state);
  if (sea.done) return -1;
  const size = crewSize(state);
  for (const far of [8, 22, FLEET.sight, layout.r * 2]) {
    let best = -1;
    let least = far;
    around(state.bay, x, y, far, (i) => {
      const its = sizeOf(layout, i);
      if (its > size || isGone(sea, i)) return;
      const way = apart(layout.x[i] ?? 0, layout.y[i] ?? 0, x, y) / (1 + its);
      if (way < least && state.fleet.every(({ to }) => to !== i)) {
        least = way;
        best = i;
      }
    });
    if (best >= 0) return best;
  }
  return -1;
}

function sail(state: State, layout: Layout, emit: Emit) {
  const speed = crewSpeed(state) * DT;
  const cap = crewHold(state);
  const sea = seaOf(state);
  state.fleet.forEach((boat, by) => {
    if (boat.wait > 0) {
      boat.wait--;
      return;
    }
    // One looks around at a time.
    if (boat.to === -1 || (boat.to >= 0 && isGone(sea, boat.to))) {
      if ((state.tick + by) % 8) return;
      // They work around the player, each on its own side.
      const { r, sight } = hullOf(state);
      const along = apart(boat.x, boat.y, state.boat.x, state.boat.y) > sight * 0.45;
      const x = along ? state.boat.x + sin(by * 2.4) * r * 3 : boat.x;
      const y = along ? state.boat.y + cos(by * 2.4) * r * 3 : boat.y;
      boat.to = choose(state, layout, x, y);
      if (boat.to < 0 && boat.kg > 0) boat.to = -2;
      if (boat.to === -1) boat.wait = TICK_RATE;
    }
    if (boat.to === -1) return;
    const home = boat.to === -2;
    const gx = home ? layout.raft.x : (layout.x[boat.to] ?? 0);
    const gy = home ? layout.raft.y : (layout.y[boat.to] ?? 0);
    const far = apart(boat.x, boat.y, gx, gy);
    const room = home ? RAFT.r + 1.5 : 0.8;
    if (far > room) {
      const go = Math.min(speed, far);
      boat.x += ((gx - boat.x) / far) * go;
      boat.y += ((gy - boat.y) / far) * go;
      return;
    }
    if (home) {
      if (boat.kg > 0) sell(state, boat.kg, by, emit);
      boat.kg = 0;
      boat.to = -1;
      return;
    }
    boat.kg += take(state, boat.to, by, emit);
    boat.wait = Math.round(FLEET.wait * TICK_RATE);
    boat.to = boat.kg >= cap ? -2 : -1;
  });
}

/** Creatures come back, the next bay opens, and the tide takes the very last pieces. */
function look(state: State, layout: Layout, emit: Emit) {
  const sea = seaOf(state);
  if (sea.done) return;
  if (sea.left <= layout.n * TIDE) {
    const rest: number[] = [];
    let large = false;
    for (let i = 0; i < layout.n; i++)
      if (!isGone(sea, i)) {
        rest.push(i);
        large ||= sizeOf(layout, i) > state.hull;
      }
    if (!large) {
      let kg = 0;
      for (const i of rest) kg += weigh(state.bay, i);
      state.kg += kg;
      state.trip.kg += kg;
      const cash = (kg + worth(state) * PAY.clear) * priceOf(state);
      earn(state, cash);
      Object.assign(sea, { gone: [], left: 0, dirt: layout.dirt, done: true });
      emit({ kind: 'clear', bay: state.bay, cash, rest });
    }
  }
  const clean = cleanOf(state, state.bay);
  while (sea.back < RETURNS.length && clean >= (RETURNS[sea.back] ?? 2)) {
    sea.back++;
    if (state.bay < BAYS.length) emit({ kind: 'return', creature: state.bay * 4 + sea.back - 1 });
  }
  if (clean >= OPENS && state.reached === state.bay) {
    state.reached++;
    state.seas[state.reached] ??= newSea(state.reached);
    emit({ kind: 'open', bay: state.reached });
  }
}

/** A can turns up somewhere on open water, in sight or a little past it. */
function float(state: State, layout: Layout) {
  const { sight, r } = hullOf(state);
  const { boat, cans } = state;
  if (cans.length >= CAN.most) {
    const lost = cans.findIndex(({ x, y }) => apart(x, y, boat.x, boat.y) > sight * 2);
    if (lost < 0) return;
    cans.splice(lost, 1);
  }
  for (let tries = 0; tries < 20; tries++) {
    const a = random(state) * 6.283185307179586;
    const far = sight * (CAN.near + random(state) * (CAN.far - CAN.near));
    const [x, y] = [boat.x + cos(a) * far, boat.y + sin(a) * far];
    const room = r + 1.5;
    if (
      Math.sqrt(x * x + y * y) < layout.r - room &&
      apart(x, y, layout.raft.x, layout.raft.y) > RAFT.r + room &&
      layout.rocks.every((rock) => apart(x, y, rock.x, rock.y) > rock.r + room) &&
      cans.every((can) => apart(x, y, can.x, can.y) > sight * 0.4)
    ) {
      cans.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
      return;
    }
  }
}

/** The clock and the tank, and the cans that fill it. */
function burn(state: State, layout: Layout, emit: Emit) {
  const { boat } = state;
  const tank = tankOf(state);
  const push = Math.min(1, Math.sqrt(boat.px ** 2 + boat.py ** 2) / FULL);
  state.left--;
  state.fuel -= burnOf(state) * (TRIP.idle + (1 - TRIP.idle) * push) * DT;
  const near = reachOf(state) + CAN.room;
  state.cans = state.cans.filter(({ x, y }) => {
    if (apart(x, y, boat.x, boat.y) > near) return true;
    state.fuel = Math.min(tank, state.fuel + tank * CAN.share);
    state.trip.cans++;
    emit({ kind: 'can', x, y });
    return false;
  });
  if (--state.nextCan <= 0) {
    state.nextCan = CAN.every * TICK_RATE;
    float(state, layout);
  }
  if (state.fuel <= 0) goHome(state, 'fuel', emit);
  else if (state.left <= 0) goHome(state, 'time', emit);
}

/** Ends the trip where the boat is: what is on board is sold, and the yard opens. */
export function goHome(state: State, why: Ending, emit: Emit) {
  sellAll(state, emit);
  Object.assign(state.boat, { vx: 0, vy: 0, px: 0, py: 0 });
  Object.assign(state, { work: -1, worked: 0, swirl: 0, bank: 0, cans: [] });
  Object.assign(state, { phase: 'yard', going: false, fuel: Math.max(0, state.fuel) });
  state.trip.end = why;
  emit({ kind: 'home', why });
}

/** A new trip from the raft of this bay, with a full tank. The clock waits for the first push. */
export function goOut(state: State) {
  moor(state);
  Object.assign(state, { phase: 'sea', going: false, cans: [] });
  Object.assign(state, { left: TRIP.seconds * TICK_RATE, fuel: tankOf(state) });
  state.nextCan = CAN.every * TICK_RATE;
  state.trip = { no: state.trip.no + 1, kg: 0, cash: 0, cans: 0, end: null };
  for (let i = 0; i < CAN.first; i++) float(state, layoutOf(state.bay));
}

export function seaStep(state: State, emit: Emit) {
  const layout = layoutOf(state.bay);
  drive(state, layout, emit);
  if (state.swirl > 0) state.swirl--;
  if (state.friend > 0) state.friend--;
  suck(state, layout, emit);
  unload(state, layout, emit);
  work(state, layout, emit);
  sail(state, layout, emit);
  look(state, layout, emit);
  burn(state, layout, emit);
}

export function startSwirl(state: State, emit: Emit) {
  if (state.charge < 1 || state.swirl > 0) return;
  state.charge = 0;
  state.swirl = Math.round(swirlSeconds(state) * TICK_RATE);
  emit({ kind: 'swirl' });
}

/** Puts the boat by the raft of a bay, and the small ones around it. */
export function moor(state: State) {
  const { raft } = layoutOf(state.bay);
  const r = (HULLS[state.hull]?.r ?? 1) + RAFT.r;
  Object.assign(state.boat, { x: raft.x, y: raft.y + r, vx: 0, vy: 0, px: 0, py: 0, stuck: -1 });
  Object.assign(state, { bank: 0, work: -1, worked: 0, swirl: 0 });
  state.fleet.forEach((boat, i) => {
    boat.x = raft.x + (i % 2 ? 1 : -1) * (RAFT.r + 1.5);
    boat.y = raft.y + (i - state.fleet.length / 2) * 1.5;
    Object.assign(boat, { to: -1, kg: 0, wait: i * 4 });
  });
}

/** Sells all that is on board, wherever the boats are. */
export function sellAll(state: State, emit: Emit) {
  let kg = state.hold;
  for (const boat of state.fleet) {
    kg += boat.kg;
    boat.kg = 0;
  }
  state.hold = 0;
  if (kg > 0) sell(state, kg, -1, emit);
}
