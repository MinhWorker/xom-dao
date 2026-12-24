/** Đàn Kiến Tha Mồi's run: the player's inputs and one deterministic tick of the house. */
import { colonyStep, earn, muster, open } from './colony.js';
import { PERKS, ROOMS, ZONES } from './content.js';
import { alarm, fall, houseStep, layTrophies } from './house.js';
import { type Emit, type Input, type State, TICK_RATE } from './model.js';
import { costOf, grow, jellyFor, level, perk, perkCost, rallyLasts, rallyWait } from './nest.js';
import { trailFrom } from './path.js';
import { AWAY, FALLS, HONEY, HOUSE, STOMP } from './tuning.js';

const DT = 1 / TICK_RATE;

/** Comes to a place: nothing of the last one is left. */
function enter(state: State, zone: number) {
  state.zone = zone;
  state.clock = 0;
  state.trails = [];
  state.morsels = [];
  state.foes = [];
  state.stomp = null;
  state.honey = null;
  state.door = 0;
  state.fallIn = 1;
  state.foeIn = [];
  state.stompIn = STOMP.every[1];
  state.honeyIn = Math.max(state.honeyIn, HONEY.every[0] / 2);
  for (const squads of [state.workers, state.soldiers])
    for (const squad of squads) Object.assign(squad, { t: 0, s: 0, m: 0, c: -1, v: 0, f: 0, w: 0 });
  layTrophies(state);
  for (let i = 0; i < FALLS.first; i++) fall(state);
}

export function newRun(seed: number): State {
  const state: State = {
    rng: seed | 0,
    clock: 0,
    next: 1,
    food: 0,
    run: 0,
    points: 0,
    income: 0,
    took: 0,
    zone: 0,
    open: 1,
    won: ZONES.map(() => 0),
    rooms: {},
    trails: [],
    workers: [],
    soldiers: [],
    door: 0,
    morsels: [],
    fallIn: 1,
    foeIn: [],
    stompIn: 0,
    honeyIn: HONEY.every[1],
    scoutIn: 0,
    foes: [],
    stomp: null,
    honey: null,
    sweet: 0,
    rally: 0,
    rallyIn: 0,
    book: {},
    house: 1,
    jelly: 0,
    perks: {},
    away: null,
  };
  muster(state);
  enter(state, 0);
  // The very first meal lies close by.
  const first = state.morsels.find(({ left }) => left > 0);
  if (first) Object.assign(first, { kind: 'com', x: 330, y: 270, left: 8, of: 8 });
  return state;
}

/** What the queen's gifts give a nest that has just begun. */
function settle(state: State) {
  state.rooms.trinhsat = Math.max(level(state, 'trinhsat'), perk(state, 'dan'));
  state.open = Math.max(state.open, 1 + perk(state, 'mo'));
  muster(state);
}

function move(state: State, emit: Emit) {
  const jelly = jellyFor(state);
  if (!jelly) return;
  const { rng, points, book, house, perks, next } = state;
  const all = state.jelly + jelly;
  Object.assign(state, newRun(rng), {
    ...{ points, book, perks, next },
    house: house + 1,
    jelly: all,
  });
  if (perk(state, 'von')) state.food = grow(HOUSE.start, HOUSE.more, perk(state, 'von'));
  settle(state);
  enter(state, state.open - 1);
  emit({ kind: 'moved', jelly });
}

function act(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'trail': {
      const pts = trailFrom(state.zone, input.pts, state.trails);
      if (pts) open(state, pts, false, emit);
      return;
    }
    case 'focus':
      for (const trail of state.trails) trail.focus = trail.id === input.trail && !trail.focus;
      return;
    case 'wipe': {
      const trail = state.trails.find(({ id }) => id === input.trail);
      if (trail) trail.gone = true;
      return;
    }
    case 'alarm':
      return alarm(state, input.x, input.y, emit);
    case 'rally': {
      const rank = level(state, 'chua');
      if (!rank || state.rallyIn > 0) return;
      state.rally = rallyLasts(rank);
      state.rallyIn = rallyWait(rank);
      emit({ kind: 'rally' });
      return;
    }
    case 'dig': {
      const { room } = input;
      const cost = costOf(state, room);
      if (level(state, room) >= ROOMS[room].max || state.open <= ROOMS[room].zone) return;
      if (state.food < cost) return emit({ kind: 'no', why: 'Chưa đủ mồi' });
      state.food -= cost;
      state.rooms[room] = level(state, room) + 1;
      muster(state);
      emit({ kind: 'dug', room, level: level(state, room) });
      return;
    }
    case 'go':
      if (input.zone >= state.open || input.zone === state.zone) return;
      enter(state, input.zone);
      emit({ kind: 'went' });
      return;
    case 'move':
      return move(state, emit);
    case 'perk': {
      const cost = perkCost(state, input.perk);
      if (perk(state, input.perk) >= PERKS[input.perk].max || state.jelly < cost) return;
      state.jelly -= cost;
      state.perks[input.perk] = perk(state, input.perk) + 1;
      settle(state);
      emit({ kind: 'perk' });
      return;
    }
    case 'back':
      state.away = null;
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) act(state, input, emit);
  const second = Math.floor(state.clock);
  state.clock += DT;
  state.rally = Math.max(0, state.rally - DT);
  state.rallyIn = Math.max(0, state.rallyIn - DT);
  houseStep(state, DT, emit);
  colonyStep(state, DT, emit);
  if (Math.floor(state.clock) !== second) {
    // Smoothed over about a minute and a half.
    state.income += (state.took - state.income) / 90;
    state.took = 0;
  }
}

/** What the ants brought in while the player was away: a share of what they usually do. */
export function goneFor(state: State, seconds: number) {
  if (seconds < AWAY.least) return;
  const food = state.income * Math.min(seconds, AWAY.hours * 3600) * AWAY.share;
  earn(state, food);
  state.took = 0;
  state.away = { seconds, food: food + (state.away?.food ?? 0) };
}
