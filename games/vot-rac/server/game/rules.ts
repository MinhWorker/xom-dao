/** The inputs, what the player buys, and a tick of the run. */

import { layoutOf } from './bays.js';
import { HULLS, UPGRADE_IDS, type UpgradeId } from './content.js';
import { costOf, income, topOf } from './economy.js';
import { type Emit, type Input, type State, TICK_RATE } from './model.js';
import { moor, newSea, seaStep, sellAll, startSwirl } from './sea.js';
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
    away: null,
  };
  moor(state);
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
      return;
    case 'swirl':
      startSwirl(state, emit);
      return;
    case 'buy': {
      const { id } = input;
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
      if (!next || !pay(state, next.cost, emit)) return;
      state.hull++;
      emit({ kind: 'launched', hull: state.hull });
      return;
    }
    case 'sail':
      if (input.bay > state.reached || input.bay === state.bay) return;
      sellAll(state, emit);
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
  seaStep(state, emit);
  if (state.tick % TICK_RATE === 0) state.cash += income(state);
}

/** What visitors and the small boats brought in while the player was away; the sea stays as it was. */
export function goneFor(state: State, seconds: number) {
  state.boat.px = 0;
  state.boat.py = 0;
  if (seconds < AWAY.least) return;
  const cash = income(state, true) * Math.min(seconds, AWAY.hours * 3600) * AWAY.share;
  if (cash < 1) return;
  state.cash += cash;
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}
