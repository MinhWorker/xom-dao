/** The inputs, what they cost, and a tick of the run: days of building with no clock, nights of holding the wall. */
import { boltsStep, mainStep, startStorm, towersStep } from './arms.js';
import { NODE_IDS, NODES, type NodeId, PERK_IDS, PERKS, type PerkId } from './content.js';
import { groundOf, plotFree } from './field.js';
import { arrive, foesStep, smoulder } from './foes.js';
import { BOW, type Emit, FINE, type Input, type State, TICK_RATE } from './model.js';
import { nightOf } from './nights.js';
import {
  awayPay,
  bonusOf,
  buildCost,
  buildHp,
  canArm,
  canBuild,
  cityHeal,
  cityHp,
  clawsFor,
  firstCash,
  firstNight,
  isLand,
  leftOf,
  nodeCost,
  nodeOpen,
  perkCost,
  placeAt,
  placeOf,
  raiseCost,
  razeWorth,
  towerHp,
} from './power.js';
import { AWAY, BONUS, RAISE } from './tuning.js';

export function newRun(seed: number): State {
  const zeros = <Id extends string>(ids: readonly Id[]) =>
    Object.fromEntries(ids.map((id) => [id, 0])) as Record<Id, number>;
  const state: State = {
    ...{ rng: seed | 0, tick: 0, phase: 'day', night: 1, held: 0, best: 0, part: 0, cash: 0 },
    ...{ ups: zeros(NODE_IDS), perks: zeros(PERK_IDS), claws: 0, clawed: 0, lives: 0 },
    ...{ arm: 'no', aim: { x: BOW.x + 12, y: BOW.y }, idle: 0, cd: 0, charge: 0, storm: 0 },
    ...{ hp: 0, clock: 0, come: 0, slain: 0, loot: 0, fast: false, onward: false, wage: 0 },
    ...{ lands: [], towers: [], foes: [], bolts: [], lobs: [], herd: [], nextId: 1, met: 0 },
    away: null,
  };
  state.cash = Math.round(firstCash(state));
  state.hp = cityHp(state);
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

/** All that was built comes back as money. */
function razeAll(state: State): number {
  let cash = 0;
  while (state.towers.length) {
    const { kind, lv } = state.towers[state.towers.length - 1] as State['towers'][number];
    cash += razeWorth(state, kind, lv);
    state.towers.pop();
  }
  while (state.lands.length) {
    cash += razeWorth(state, (state.lands[state.lands.length - 1] as State['lands'][number]).kind);
    state.lands.pop();
  }
  state.cash += cash;
  return cash;
}

function build(state: State, { id, at }: Extract<Input, { act: 'build' }>, emit: Emit) {
  if (!canBuild(state, id)) return;
  const place = placeOf(state.night);
  for (const cell of at) {
    if (!plotFree(place, cell) || state.towers.some((tower) => tower.at === cell)) continue;
    const land = state.lands.find((it) => it.at === cell);
    // A tower may stand on a mound, and a mound be raised only on bare ground.
    if (land && (isLand(id) || land.kind !== 'go')) continue;
    if (!leftOf(state, id)) {
      emit({ kind: 'no' });
      return;
    }
    if (!pay(state, buildCost(state, id), emit)) return;
    if (isLand(id))
      state.lands.push({ at: cell, kind: id, hp: id === 'luy' ? buildHp(state, id) : 0 });
    else state.towers.push({ at: cell, kind: id, lv: 1, hp: buildHp(state, id), cd: 0, jam: 0 });
    emit({ kind: 'built', id, at: cell });
  }
}

function raze(state: State, at: number, emit: Emit) {
  const tower = state.towers.find((it) => it.at === at);
  const land = state.lands.find((it) => it.at === at);
  const gone = tower ?? land;
  if (!gone) return;
  const cash = razeWorth(state, gone.kind, tower?.lv);
  if (tower) state.towers = state.towers.filter((it) => it !== tower);
  else state.lands = state.lands.filter((it) => it !== land);
  state.cash += cash;
  emit({ kind: 'razed', at, cash });
}

/** Everything whole and still again. */
function mend(state: State) {
  Object.assign(state, { foes: [], bolts: [], lobs: [], herd: [], storm: 0, cd: 0 });
  for (const land of state.lands) land.hp = land.kind === 'luy' ? buildHp(state, 'luy') : 0;
  for (const tower of state.towers)
    Object.assign(tower, { hp: towerHp(state, tower), cd: 0, jam: 0 });
  state.hp = cityHp(state);
}

function nightfall(state: State, emit: Emit) {
  mend(state);
  Object.assign(state, { phase: 'night', clock: 0, come: 0, slain: 0, loot: 0 });
  emit({ kind: 'dusk', night: state.night });
}

function dawn(state: State, emit: Emit) {
  const { night, loot } = state;
  const bonus = Math.round(loot * BONUS * bonusOf(state));
  state.cash += bonus;
  state.wage = Math.max(state.wage, loot + bonus);
  state.held = Math.max(state.held, night);
  const record = night > state.best;
  if (record) {
    state.best = night;
    state.part = 0;
  }
  state.night++;
  state.phase = 'day';
  state.clock = 0;
  emit({ kind: 'dawn', night, cash: loot, bonus, record });
  if (placeAt(state.night) !== placeAt(night)) {
    const cash = razeAll(state);
    emit({ kind: 'moved', place: placeAt(state.night), cash });
  }
  mend(state);
}

function fall(state: State, emit: Emit) {
  const { night, loot } = state;
  const share = shareOf(state);
  if (night === state.best + 1) state.part = Math.max(state.part, Math.floor(share * 99));
  state.phase = 'day';
  state.clock = 0;
  state.onward = false;
  mend(state);
  emit({ kind: 'fallen', night, cash: loot, share });
}

/** How much of this night's horde is gone, 0 to 1. */
export const shareOf = (state: State): number =>
  Math.min(1, state.slain / Math.max(1, nightOf(state.night).arrivals.length));

/** What stays of a life: unlocked things, if the turtle remembers them. */
const kept = (state: State, id: NodeId): number =>
  state.perks.nho && !NODES[id].by ? Math.min(1, state.ups[id]) : 0;

function rebirth(state: State, emit: Emit) {
  const claws = clawsFor(state.held);
  if (!claws) return;
  state.lands = [];
  state.towers = [];
  state.claws += claws;
  state.clawed += claws;
  state.lives++;
  for (const id of NODE_IDS) state.ups[id] = kept(state, id);
  if (!canArm(state, state.arm)) state.arm = 'no';
  startLife(state);
  emit({ kind: 'reborn', claws });
}

function startLife(state: State) {
  state.night = Math.min(firstNight(state), state.best + 1);
  state.held = state.night - 1;
  state.charge = 0;
  state.cash = Math.round(firstCash(state));
  mend(state);
}

/** A perk that sets how a life begins counts at once, as long as this one has not begun. */
const untouched = (state: State): boolean =>
  !state.lands.length &&
  !state.towers.length &&
  state.held === state.night - 1 &&
  state.held <= 5 * state.perks.truoc &&
  NODE_IDS.every((id) => state.ups[id] === kept(state, id));

function buyPerk(state: State, id: PerkId, emit: Emit) {
  const price = perkCost(state, id);
  if (state.perks[id] >= PERKS[id].max) return;
  if (state.claws < price) {
    emit({ kind: 'no' });
    return;
  }
  const fresh = untouched(state);
  state.claws -= price;
  state.perks[id]++;
  if (fresh && (id === 'truoc' || id === 'cong')) startLife(state);
  state.hp = cityHp(state);
  emit({ kind: 'perk', id, level: state.perks[id] });
}

function act(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'aim':
      state.aim = { x: input.x / FINE, y: input.y / FINE };
      state.idle = 0;
      return;
    case 'arm':
      if (canArm(state, input.id)) state.arm = input.id;
      return;
    case 'storm':
      startStorm(state, emit);
      return;
    case 'fast':
      state.fast = input.on && state.perks.mat > 0;
      return;
    case 'onward':
      state.onward = input.on && state.perks.nhac > 0;
      return;
    case 'back':
      state.away = null;
      return;
  }
  // The rest is for the day.
  if (state.phase !== 'day') return;
  switch (input.act) {
    case 'buy': {
      const { id } = input;
      if (state.ups[id] >= NODES[id].max || !nodeOpen(state, id)) return;
      if (!pay(state, nodeCost(state, id), emit)) return;
      state.ups[id]++;
      if (id === 'thanh') state.hp = cityHp(state);
      if (id === 'nen') mend(state);
      emit({ kind: 'bought', id, level: state.ups[id] });
      return;
    }
    case 'build':
      build(state, input, emit);
      return;
    case 'raze':
      raze(state, input.at, emit);
      return;
    case 'raise': {
      const tower = state.towers.find((it) => it.at === input.at);
      if (!tower || tower.lv >= RAISE.most) return;
      if (!pay(state, raiseCost(state, tower.kind, tower.lv), emit)) return;
      tower.lv++;
      tower.hp = towerHp(state, tower);
      emit({ kind: 'raised', at: tower.at, lv: tower.lv });
      return;
    }
    case 'night':
      nightfall(state, emit);
      return;
    case 'rebirth':
      rebirth(state, emit);
      return;
    case 'perk':
      buyPerk(state, input.id, emit);
  }
}

/** How long the day lasts when nights follow by themselves (ticks). */
const BREATH = TICK_RATE * 3;

function nightStep(state: State, emit: Emit) {
  state.clock++;
  arrive(state, emit);
  const ground = groundOf(state);
  mainStep(state, ground, emit);
  boltsStep(state, ground, emit);
  towersStep(state, ground, emit);
  smoulder(state, emit);
  foesStep(state, ground, emit);
  state.foes = state.foes.filter((foe) => foe.hp > 0);
  if (state.hp <= 0) {
    fall(state, emit);
    return;
  }
  if (state.clock % TICK_RATE === 0) state.hp = Math.min(cityHp(state), state.hp + cityHeal(state));
  if (state.come >= nightOf(state.night).arrivals.length && !state.foes.length) dawn(state, emit);
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  state.tick++;
  for (const input of inputs) act(state, input, emit);
  if (state.phase === 'day') {
    state.clock++;
    if (state.onward && state.clock > BREATH) nightfall(state, emit);
    return;
  }
  nightStep(state, emit);
  if (state.fast && state.phase === 'night') nightStep(state, emit);
}

/** What the city earned while the player was away; the field stays as it was. */
export function goneFor(state: State, seconds: number) {
  if (seconds < AWAY.least) return;
  const cash = Math.round(awayPay(state, seconds));
  if (cash < 1) return;
  state.cash += cash;
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}

export const scoreOf = (state: State): number => state.best * 100 + state.part;
