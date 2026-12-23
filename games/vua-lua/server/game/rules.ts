/** Vựa Lúa's run: one deterministic tick of the farm, the workshops, the market and the sky. */
import { random } from '@xomdao/solo';
import {
  CLIMATE,
  CROPS,
  GOALS,
  ITEM_IDS,
  type Item,
  PERKS,
  type PerkId,
  UPGRADES,
  type UpgradeId,
  type Weather,
} from './content.js';
import { farmStep, feed, newPlot, storm, tap } from './farm.js';
import { count, earn, grow, no, perk, tidy, up } from './house.js';
import { type Emit, type Input, type State, TICK_RATE } from './model.js';
import { deliver, newFashion, newFeast, refuse, sell, tradeSecond, tradeStep } from './trade.js';
import { AWAY, DAY, FIELD, HEIR, SEASON_DAYS } from './tuning.js';
import { build, hire, poke, post, recipesOf, worksStep } from './works.js';

const DT = 1 / TICK_RATE;

const each = (value: number) =>
  Object.fromEntries(ITEM_IDS.map((id) => [id, value])) as Record<Item, number>;

export function newRun(seed: number): State {
  const state: State = {
    rng: seed | 0,
    day: 0,
    clock: 0,
    weather: 'nang',
    ahead: ['may', 'nang', 'mua'],
    cash: 12,
    fame: 0,
    allFame: 0,
    level: 1,
    income: 0,
    took: 0,
    store: each(0),
    known: [],
    market: each(1),
    hot: null,
    keep: {},
    plots: Array.from({ length: FIELD.start }, () => newPlot()),
    hands: [],
    duties: { cay: true, gieo: true, tuoi: true, sau: true, gat: true, bon: false },
    works: {},
    crew: 0,
    ups: {},
    orders: [],
    next: 20,
    serial: 0,
    loyal: {},
    goal: 0,
    counts: {},
    born: 1,
    gold: 0,
    perks: {},
    away: null,
  };
  return state;
}

function drawWeather(state: State, season: number): Weather {
  const odds = CLIMATE[season] ?? [];
  let roll = random(state) * odds.reduce((sum, [, n]) => sum + n, 0);
  for (const [weather, n] of odds) {
    roll -= n;
    if (roll < 0) return weather;
  }
  return 'may';
}

function dawn(state: State, emit: Emit) {
  state.clock -= DAY;
  state.day++;
  const fresh = state.day % SEASON_DAYS === 0;
  state.weather = state.ahead.shift() ?? 'may';
  const coming = Math.floor((state.day + state.ahead.length + 1) / SEASON_DAYS) % 4;
  state.ahead.push(drawWeather(state, coming));
  if (state.weather === 'bao') storm(state);
  newFashion(state);
  emit({ kind: 'day', weather: state.weather, season: fresh });
  if (fresh) newFeast(state, emit);
}

export const landCost = (state: State) =>
  tidy(grow(FIELD.cost, FIELD.rise, state.plots.length - FIELD.start - 2 * perk(state, 'ruong')));

export const upgradeCost = (state: State, id: UpgradeId) =>
  tidy(grow(UPGRADES[id].cost, UPGRADES[id].rise, up(state, id)));

export const perkCost = (state: State, id: PerkId) => PERKS[id].cost * (perk(state, id) + 1);

/** Golden grains the next generation would get now. */
export const goldFor = (state: State) =>
  state.level < HEIR.level ? 0 : Math.max(1, Math.floor(Math.sqrt(state.fame / HEIR.fame)));

export const goalDone = (state: State) => {
  const goal = GOALS[state.goal];
  return goal !== undefined && (state.counts[goal.count] ?? 0) >= goal.need;
};

/** Hands the land on: a new farm with the family's grains, perks, name and goals. */
function heir(state: State, emit: Emit) {
  const gold = goldFor(state);
  if (!gold) return;
  const fresh = newRun(state.rng);
  const { allFame, goal, counts, born, perks } = state;
  const all = state.gold + gold;
  Object.assign(state, fresh, { allFame, goal, counts, born: born + 1, perks, gold: all });
  count(state, 'doi');
  settle(state);
  emit({ kind: 'heir', gold });
}

/** What the perks give a farm that has just begun. */
function settle(state: State) {
  while (state.plots.length < FIELD.start + 2 * perk(state, 'ruong')) state.plots.push(newPlot());
  while (state.crew < perk(state, 'con')) {
    state.crew++;
    state.hands.push({ plot: -1, walk: 0 });
  }
  state.cash = Math.max(state.cash, grow(12, 5, perk(state, 'von')));
}

function act(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'tap':
      return tap(state, input.plot, emit);
    case 'feed':
      if (!feed(state, input.plot, emit)) no(emit, 'Chưa bón được');
      return;
    case 'plan': {
      if (CROPS[input.crop].level > state.level) return;
      for (const [i, plot] of state.plots.entries()) {
        if (input.plot === null || input.plot === i) plot.plan = input.crop;
      }
      return;
    }
    case 'duty':
      state.duties[input.duty] = input.on;
      return;
    case 'land': {
      const cost = landCost(state);
      if (state.plots.length >= FIELD.plots) return;
      if (state.cash < cost) return no(emit, 'Không đủ tiền');
      state.cash -= cost;
      state.plots.push(newPlot(state.plots.at(-1)?.plan));
      count(state, 'thua');
      emit({ kind: 'bought' });
      return;
    }
    case 'build':
      if (!state.works[input.station]) build(state, input.station, emit);
      return;
    case 'raise':
      if (state.works[input.station]) build(state, input.station, emit);
      return;
    case 'recipe': {
      const works = state.works[input.station];
      if (works && recipesOf(state, input.station).includes(input.recipe)) {
        works.recipe = input.recipe;
        works.on = true;
        works.stop = 0;
      }
      return;
    }
    case 'switch': {
      const works = state.works[input.station];
      if (works) works.on = input.on;
      return;
    }
    case 'stop': {
      const works = state.works[input.station];
      if (works) works.stop = input.at;
      return;
    }
    case 'poke':
      return poke(state, input.station, emit);
    case 'hire':
      return hire(state, emit);
    case 'post':
      return post(state, input.station, input.by, emit);
    case 'sell':
      return sell(state, input.item, input.count, false, emit);
    case 'keep':
      if (input.count === null) delete state.keep[input.item];
      else if (up(state, 'co-hang')) state.keep[input.item] = input.count;
      return;
    case 'deliver':
      return deliver(state, input.order, emit);
    case 'refuse':
      return refuse(state, input.order);
    case 'upgrade': {
      const { max, level } = UPGRADES[input.id];
      const cost = upgradeCost(state, input.id);
      if (up(state, input.id) >= max || state.level < level) return;
      if (state.cash < cost) return no(emit, 'Không đủ tiền');
      state.cash -= cost;
      state.ups[input.id] = up(state, input.id) + 1;
      emit({ kind: 'bought' });
      return;
    }
    case 'goal': {
      const goal = GOALS[state.goal];
      if (!goal || !goalDone(state)) return;
      state.goal++;
      state.cash += goal.cash;
      emit({ kind: 'goal', cash: goal.cash });
      return;
    }
    case 'heir':
      return heir(state, emit);
    case 'perk': {
      const cost = perkCost(state, input.id);
      if (perk(state, input.id) >= PERKS[input.id].max || state.gold < cost) return;
      state.gold -= cost;
      state.perks[input.id] = perk(state, input.id) + 1;
      settle(state);
      emit({ kind: 'bought' });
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
  farmStep(state, emit);
  worksStep(state, emit);
  tradeStep(state, emit);
  if (Math.floor(state.clock) !== second) {
    tradeSecond(state, emit);
    // Smoothed over about four minutes.
    state.income += (state.took - state.income) / 240;
    state.took = 0;
  }
  if (state.clock >= DAY - 1e-6) dawn(state, emit);
}

/** What the house earned while the player was away: a share of its usual income. */
export function goneFor(state: State, seconds: number) {
  if (seconds < AWAY.least) return;
  const time = Math.min(seconds, AWAY.hours * 3600);
  const cash = state.income * time * (AWAY.share + AWAY.more * perk(state, 'nha'));
  earn(state, cash);
  state.took = 0;
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}
