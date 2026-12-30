/** The inputs, what the player buys, and a tick of the run. */

import { layoutOf } from './bays.js';
import { HULLS, UPGRADE_IDS, type UpgradeId } from './content.js';
import { costOf, income, seaOf, topOf } from './economy.js';
import { type Emit, type Input, type State, TICK_RATE } from './model.js';
import { goHome, goOut, moor, newSea, seaStep, startSwirl } from './sea.js';
import { AWAY, RAFT } from './tuning.js';

export function newRun(seed: number): State {
  const state: State = {
    ...{ rng: seed | 0, tick: 0, cash: 0, kg: 0, hull: 0 },
    ups: Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])) as Record<UpgradeId, number>,
    ...{ bay: 0, reached: 0, seas: [newSea(0)] },
    boat: { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, stuck: -1 },
    ...{ hold: 0, bank: 0, charge: 0, swirl: 0, work: -1, worked: 0, friend: 0 },
    fleet: [],
    met: false,
    ...{ phase: 'sea', going: false, left: 0, fuel: 0, cans: [], nextCan: 0 },
    trip: { no: 0, kg: 0, cash: 0, cans: 0, end: null },
    away: null,
  };
  goOut(state);
  return state;
}

/** A run from before trips: it goes on in the yard, its engine as good as the rest of the boat. */
export function fromEndless(old: unknown): State {
  const state = { ...newRun(0), ...(old as State) };
  const { reach, pull, hold, speed } = state.ups;
  const level = Math.floor((reach + pull + hold + speed) / 4);
  state.ups = { ...state.ups, tank: level, thrift: level };
  for (const id of ['tank', 'thrift'] as const) state.ups[id] = Math.min(level, topOf(state, id));
  goHome(state, 'time', () => {});
  state.trip = { no: 0, kg: 0, cash: 0, cans: 0, end: null };
  return state;
}

function pay(state: State, price: number, emit: Emit): boolean {
  if (state.cash < price) {
    emit({ kind: 'no' });
    return false;
  }
  state.cash -= price;
  return true;
}

function act(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'go':
      state.boat.px = input.x;
      state.boat.py = input.y;
      if (state.phase === 'sea' && (input.x || input.y)) state.going = true;
      return;
    case 'swirl':
      if (state.going) startSwirl(state, emit);
      return;
    case 'rest':
      state.going = false;
      Object.assign(state.boat, { vx: 0, vy: 0, px: 0, py: 0 });
      return;
    case 'home':
      if (state.phase === 'sea' && seaOf(state).done) goHome(state, 'back', emit);
      return;
    case 'out':
      if (state.phase !== 'yard') return;
      goOut(state);
      emit({ kind: 'out' });
      return;
    case 'buy': {
      const { id } = input;
      if (state.phase !== 'yard') return;
      if (state.ups[id] >= topOf(state, id) || !pay(state, costOf(state, id), emit)) return;
      state.ups[id]++;
      if (id === 'fleet') {
        const { raft } = layoutOf(state.bay);
        const side = state.fleet.length % 2 ? 1 : -1;
        const x = raft.x + side * (RAFT.r + 1.5);
        state.fleet.push({ x, y: raft.y, to: -1, kg: 0, wait: 0 });
      }
      emit({ kind: 'bought', id, level: state.ups[id] });
      return;
    }
    case 'hull': {
      const next = HULLS[state.hull + 1];
      if (state.phase !== 'yard' || !next || !pay(state, next.cost, emit)) return;
      state.hull++;
      emit({ kind: 'launched', hull: state.hull });
      return;
    }
    case 'sail':
      if (state.phase !== 'yard' || input.bay > state.reached || input.bay === state.bay) return;
      state.bay = input.bay;
      moor(state);
      emit({ kind: 'sailed', bay: state.bay });
      return;
    case 'back':
      state.away = null;
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  state.tick++;
  for (const input of inputs) act(state, input, emit);
  if (state.going) seaStep(state, emit);
  if (state.tick % TICK_RATE === 0) state.cash += income(state);
}

/** What visitors and the small boats brought in while the player was away; the sea stays as it was. */
export function goneFor(state: State, seconds: number) {
  state.boat.px = 0;
  state.boat.py = 0;
  state.going = false;
  if (seconds < AWAY.least) return;
  const cash = income(state, true) * Math.min(seconds, AWAY.hours * 3600) * AWAY.share;
  if (cash < 1) return;
  state.cash += cash;
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}
