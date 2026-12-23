/** The workshops: batches made from the store by the crew, by hand or by themselves. */
import { random } from '@xomdao/solo';
import {
  type Item,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  type RecipeId,
  STATION_IDS,
  STATIONS,
  type StationId,
  WEATHER,
} from './content.js';
import { cap, count, give, grow, levelOf, no, perk, tidy, up } from './house.js';
import { type Emit, type State, TICK_RATE, type Works } from './model.js';
import { CREW, WORKS } from './tuning.js';

const DT = 1 / TICK_RATE;

export const recipesOf = (state: State, id: StationId): RecipeId[] =>
  RECIPE_IDS.filter((r) => RECIPES[r].station === id && RECIPES[r].level <= state.level);

export const tierOf = (level: number) =>
  level >= WORKS.tiers[1] ? 2 : level >= WORKS.tiers[0] ? 1 : 0;
/** How many recipes one batch holds. */
export const sizeOf = (level: number) => [1, 2, 4][tierOf(level)] ?? 1;

export const buildCost = (state: State, id: StationId) =>
  tidy(grow(STATIONS[id].cost, WORKS.rise, levelOf(state, id)));

/** The first good a recipe makes: what its workshop is told to stop at. */
export const mainOf = (id: RecipeId) => Object.keys(RECIPES[id].makes)[0] as Item;

const entries = (bag: Recipe['takes']) => Object.entries(bag) as [Item, number][];

/** Which fuel makes this recipe faster, if the farm has the stove for it. */
const burns = (state: State, id: StationId) =>
  up(state, 'bep-trau') > 0 && (id === 'bep' || id === 'lo-banh' || id === 'lo-ruou');

/** Seconds of work one second gives, by its crew; 0 when nobody is there or the sky forbids. */
export function paceOf(state: State, id: StationId): number {
  const works = state.works[id];
  if (!works) return 0;
  let pace = grow(1, WORKS.speed, works.level - 1) / sizeOf(works.level);
  if (id === 'san-phoi') {
    const dry = WEATHER[state.weather].dry;
    pace *= dry >= 0.8 || !up(state, 'say') ? dry : Math.max(dry, 0.9);
  }
  if (burns(state, id) && state.store.trau >= 1) pace *= 1.35;
  pace *= 1 + 0.15 * perk(state, 'nghe');
  if (STATIONS[id].alone) return pace;
  return pace * works.crew * (1 + 0.15 * up(state, 'tay'));
}

/** Seconds one batch asks for. */
export const timeOf = (id: RecipeId, size: number) => RECIPES[id].time * size;

export type Halt = 'off' | 'takes' | 'full' | 'cash' | 'crew' | 'sky';

/** Why a workshop stands still, or null while it works. */
export function haltOf(state: State, id: StationId): Halt | null {
  const works = state.works[id];
  if (!works) return null;
  if (works.done < 0) {
    if (!works.on) return 'off';
    const why = cannot(state, works, sizeOf(works.level)) && cannot(state, works, 1);
    if (why) return why;
  }
  if (paceOf(state, id) <= 0) return STATIONS[id].alone ? 'sky' : 'crew';
  return null;
}

function cannot(state: State, works: Works, size: number): Halt | null {
  const recipe: Recipe = RECIPES[works.recipe];
  const main = mainOf(works.recipe);
  if (state.store[main] >= (works.stop || cap(state))) return 'full';
  for (const [item, n] of entries(recipe.takes)) if (state.store[item] < n * size) return 'takes';
  return state.cash < recipe.cost * size ? 'cash' : null;
}

/** Takes a batch's goods from the store: a full one, or a single recipe when there is no more. */
function begin(state: State, id: StationId, works: Works): boolean {
  if (!works.on) return false;
  const full = sizeOf(works.level);
  const size = !cannot(state, works, full) ? full : !cannot(state, works, 1) ? 1 : 0;
  if (!size) return false;
  const recipe: Recipe = RECIPES[works.recipe];
  for (const [item, n] of entries(recipe.takes)) state.store[item] -= n * size;
  state.cash -= recipe.cost * size;
  if (burns(state, id) && state.store.trau >= 1) state.store.trau--;
  if (id === 'san-phoi' && up(state, 'say') && WEATHER[state.weather].dry < 0.8)
    state.store.trau = Math.max(0, state.store.trau - 1);
  works.done = 0;
  works.size = size;
  works.batch = works.recipe;
  return true;
}

function work(state: State, id: StationId, works: Works, seconds: number, emit: Emit) {
  if (works.done < 0 && !begin(state, id, works)) return;
  works.done += seconds;
  if (works.done < timeOf(works.batch, works.size)) return;
  const lucky = random(state) < 0.06 * up(state, 'kheo');
  let shown = false;
  for (const [item, n] of entries(RECIPES[works.batch].makes)) {
    const made = n * works.size * (lucky ? 2 : 1);
    give(state, item, made);
    count(state, `ra:${item}`, made);
    if (!shown) emit({ kind: 'made', station: id, item, count: made, lucky });
    shown = true;
  }
  works.done = -1;
}

export function worksStep(state: State, emit: Emit) {
  for (const id of STATION_IDS) {
    const works = state.works[id];
    if (!works) continue;
    const pace = paceOf(state, id);
    if (pace > 0) work(state, id, works, pace * DT, emit);
  }
}

/** The player's own hand in a workshop. The sun cannot be hurried. */
export function poke(state: State, id: StationId, emit: Emit) {
  const works = state.works[id];
  if (!works || id === 'san-phoi') return;
  const why = works.done < 0 ? haltOf(state, id) : null;
  if (why && why !== 'crew') return no(emit, HALTS[why]);
  emit({ kind: 'poke', station: id });
  const power = WORKS.tap * (1 + 0.5 * up(state, 'liem'));
  work(state, id, works, power * grow(1, WORKS.speed, works.level - 1), emit);
}

export const HALTS: Record<Halt, string> = {
  off: 'Đang nghỉ',
  takes: 'Thiếu nguyên liệu',
  full: 'Đã đủ hàng',
  cash: 'Không đủ tiền mua đồ nấu',
  crew: 'Chưa có người làm',
  sky: 'Chờ nắng',
};

export function build(state: State, id: StationId, emit: Emit) {
  const works = state.works[id];
  const cost = buildCost(state, id);
  if (state.level < STATIONS[id].level || (works && works.level >= WORKS.top)) return;
  if (state.cash < cost) return no(emit, 'Không đủ tiền');
  state.cash -= cost;
  if (works) works.level++;
  else {
    const recipe = recipesOf(state, id)[0];
    if (!recipe) return;
    state.works[id] = {
      level: 1,
      crew: 0,
      recipe,
      on: true,
      stop: 0,
      done: -1,
      size: 1,
      batch: recipe,
    };
    count(state, `xay:${id}`);
  }
  emit({ kind: 'built', station: id, level: levelOf(state, id) });
}

export const hireCost = (state: State) =>
  tidy(grow(CREW.cost, CREW.rise, state.crew - perk(state, 'con')));

export function hire(state: State, emit: Emit) {
  const cost = hireCost(state);
  if (state.level < 2 || state.crew >= CREW.top + perk(state, 'con')) return;
  if (state.cash < cost) return no(emit, 'Không đủ tiền');
  state.cash -= cost;
  state.crew++;
  state.hands.push({ plot: -1, walk: 0 });
  count(state, 'thue');
  emit({ kind: 'bought' });
}

/** Moves one of the crew between the fields and a workshop. */
export function post(state: State, id: StationId, by: 1 | -1, emit: Emit) {
  const works = state.works[id];
  if (!works || STATIONS[id].alone) return;
  if (by > 0) {
    if (works.crew >= WORKS.crew) return;
    if (!state.hands.length) return no(emit, 'Không còn ai ngoài ruộng');
    state.hands.pop();
    works.crew++;
  } else if (works.crew > 0) {
    works.crew--;
    state.hands.push({ plot: -1, walk: 0 });
  }
}
