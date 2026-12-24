/** The inputs, the camp's economy and a tick of the run. */
import { randomInt } from '@xomdao/solo';
import {
  ARTIFACT_TOP,
  type ArtifactId,
  BEASTS,
  UPGRADE_IDS,
  UPGRADES,
  type UpgradeId,
} from './content.js';
import { diveStep, meteor, openDive, throwBomb } from './dive.js';
import {
  artifact,
  coreHp,
  cost,
  income,
  offered,
  ROWS,
  rigCost,
  spareArtifacts,
} from './economy.js';
import type { Emit, Input, State } from './model.js';
import { AWAY, RIG } from './tuning.js';

const RIGS = 7;
const noUps = () =>
  Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])) as Record<UpgradeId, number>;

export function newRun(seed: number): State {
  return {
    rng: seed | 0,
    phase: 'camp',
    tick: 0,
    cash: 0,
    ups: noUps(),
    rigs: Array(RIGS).fill(0),
    reached: 0,
    deepest: 0,
    core: 0,
    islands: 0,
    relics: [],
    artifacts: {},
    offer: [],
    dive: null,
    tale: null,
    dives: 0,
    slain: BEASTS.map(() => 0),
    away: null,
  };
}

function surface(state: State, dark: boolean, emit: Emit) {
  const { dive } = state;
  if (!dive) return;
  const deepest = Math.max(0, dive.deepest + 1);
  state.tale = {
    cash: dive.cash,
    haul: dive.haul,
    deepest,
    record: deepest > state.deepest,
    relics: dive.relics,
  };
  state.cash += dive.cash;
  state.deepest = Math.max(state.deepest, deepest);
  state.relics.push(...dive.relics);
  state.dive = null;
  state.phase = 'camp';
  emit({ kind: 'up', cash: dive.cash, dark });
}

/** The core is broken: what lay in it is offered. */
function breakThrough(state: State, emit: Emit) {
  state.deepest = ROWS;
  emit({ kind: 'through' });
  surface(state, false, emit);
  const left = spareArtifacts(state, ARTIFACT_TOP);
  state.offer = [];
  while (left.length && state.offer.length < 3) {
    const [id] = left.splice(randomInt(state, left.length), 1);
    if (id) state.offer.push(id);
  }
  state.phase = 'gift';
}

/** Climbs out on the next island: only artifacts, relics and strong arms come along. */
function climbOut(state: State, gift: ArtifactId | undefined, emit: Emit) {
  if (gift) state.artifacts[gift] = artifact(state, gift) + 1;
  state.islands++;
  Object.assign(state, {
    phase: 'camp',
    cash: 0,
    ups: noUps(),
    rigs: Array(RIGS).fill(0),
    reached: 0,
    deepest: 0,
    core: 0,
    offer: [],
    tale: null,
  } satisfies Partial<State>);
  emit({ kind: 'island', island: state.islands });
}

function act(state: State, input: Input, emit: Emit) {
  const { dive } = state;
  if (dive) {
    if (input.act === 'go') dive.way = input.way;
    else if (input.act === 'bomb') throwBomb(dive, emit);
    else if (input.act === 'up') surface(state, false, emit);
    return;
  }
  if (state.phase === 'gift') {
    if (input.act === 'gift' && (state.offer[input.pick] || !state.offer.length))
      climbOut(state, state.offer[input.pick], emit);
    return;
  }
  switch (input.act) {
    case 'dive': {
      if (input.from > state.reached) return;
      state.phase = 'dive';
      state.dives++;
      state.away = null;
      state.dive = openDive(state, input.from);
      emit({ kind: 'down', from: input.from });
      meteor(state, state.dive, emit);
      return;
    }
    case 'buy': {
      const { id } = input;
      if (state.ups[id] >= UPGRADES[id].max || !offered(state, id)) return;
      const price = cost(state, id);
      if (state.cash < price) return emit({ kind: 'no' });
      state.cash -= price;
      state.ups[id]++;
      emit({ kind: 'bought', id, level: state.ups[id] });
      return;
    }
    case 'rig': {
      const level = state.rigs[input.layer] ?? 0;
      // A rig stands on ground that has been dug through.
      if (input.layer >= state.reached || level >= RIG.max) return;
      const price = rigCost(input.layer, level);
      if (state.cash < price) return emit({ kind: 'no' });
      state.cash -= price;
      state.rigs[input.layer] = level + 1;
      emit({ kind: 'rigged', layer: input.layer, level: level + 1 });
      return;
    }
    case 'back':
      state.away = null;
  }
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  state.tick++;
  for (const input of inputs) act(state, input, emit);
  if (state.tick % 30 === 0) state.cash += income(state) / 2;
  const { dive } = state;
  if (!dive) return;
  diveStep(state, dive, emit);
  if (state.core >= coreHp(state)) breakThrough(state, emit);
  else if (dive.lamp <= 0) surface(state, true, emit);
}

/** What the rigs dug while the player was away. */
export function goneFor(state: State, seconds: number) {
  if (seconds < AWAY.least) return;
  const cash = income(state) * Math.min(seconds, AWAY.hours * 3600) * AWAY.share;
  if (cash <= 0) return;
  state.cash += cash;
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}
