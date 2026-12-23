/** The computer at Vựa Lúa: plays `?demo&auto` and the balance simulator, sensibly but not cleverly. */
import {
  type Bag,
  CROP_IDS,
  CROPS,
  type CropId,
  ITEMS,
  type Item,
  RECIPES,
  type Recipe,
  type RecipeId,
  STATION_IDS,
  STATIONS,
  UPGRADE_IDS,
  UPGRADES,
} from './content.js';
import { blocked, canFeed, jobOf } from './farm.js';
import { cap, seasonOf, up, worth } from './house.js';
import type { Input, State } from './model.js';
import { goalDone, landCost, upgradeCost } from './rules.js';
import { canMake, enough, quote } from './trade.js';
import { FIELD, WORKS } from './tuning.js';
import { buildCost, haltOf, hireCost, mainOf, recipesOf } from './works.js';

const entries = (bag: Bag) => Object.entries(bag) as [Item, number][];

/** What the open orders still lack, down to the raw goods. */
function wanted(state: State): Record<string, number> {
  const need: Record<string, number> = {};
  const ask = (item: Item, n: number, depth: number) => {
    need[item] = (need[item] ?? 0) + n;
    const short = (need[item] ?? 0) - state.store[item];
    if (short <= 0 || depth > 4) return;
    const recipe = makerOf(state, item);
    if (!recipe) return;
    const { takes, makes }: Recipe = RECIPES[recipe];
    const batches = Math.min(short, n) / (makes[item] ?? 1);
    for (const [i, m] of entries(takes)) ask(i, m * batches, depth + 1);
  };
  for (const order of state.orders) for (const [i, n] of entries(order.wants)) ask(i, n, 0);
  return need;
}

/** The recipe that makes most of a good. */
function makerOf(state: State, item: Item): RecipeId | null {
  let best: RecipeId | null = null;
  let most = 0;
  for (const id of STATION_IDS) {
    if (!state.works[id]) continue;
    for (const r of recipesOf(state, id)) {
      const { makes }: Recipe = RECIPES[r];
      if ((makes[item] ?? 0) > most) {
        most = makes[item] ?? 0;
        best = r;
      }
    }
  }
  return best;
}

/** Taps for one moment: the plots that wait, then the workshops with nobody in them. */
export function hands(state: State, taps: number): Input[] {
  const inputs: Input[] = [];
  const taken = new Set(state.hands.map((h) => h.plot));
  for (const [plot, p] of state.plots.entries()) {
    if (inputs.length >= taps) return inputs;
    const job = jobOf(p);
    if (job && !taken.has(plot) && !blocked(state, p, job)) inputs.push({ act: 'tap', plot });
  }
  for (const station of STATION_IDS) {
    if (inputs.length >= taps) return inputs;
    const works = state.works[station];
    if (works && !STATIONS[station].alone && haltOf(state, station) === 'crew')
      inputs.push({ act: 'poke', station });
  }
  return inputs;
}

/** Decisions, made every second or so. */
export function decide(state: State): Input[] {
  const inputs: Input[] = [];
  const need = wanted(state);
  if (goalDone(state)) inputs.push({ act: 'goal' });
  for (const order of state.orders) {
    if (enough(state, order)) {
      inputs.push({ act: 'deliver', order: order.id });
      return inputs;
    }
  }
  plan(state, need, inputs);
  staff(state, need, inputs);
  spend(state, inputs);
  market(state, need, inputs);
  return inputs;
}

function plan(state: State, need: Record<string, number>, inputs: Input[]) {
  const crops = CROP_IDS.filter((c) => CROPS[c].level <= state.level);
  const sown: Partial<Record<CropId, number>> = {};
  for (const p of state.plots) {
    if (p.stage === 'grow' && p.crop) sown[p.crop] = (sown[p.crop] ?? 0) + 8;
  }
  for (const [i, plot] of state.plots.entries()) {
    if (plot.stage !== 'ready' && plot.stage !== 'bare') continue;
    if (plot.soil < 55 && canFeed(state, plot)) inputs.push({ act: 'feed', plot: i });
    let best: CropId = 'te';
    let top = -1;
    for (const crop of crops) {
      const { item, grow, seasons, seed } = CROPS[crop];
      if (state.cash < seed * 3) continue;
      const raw = state.store[item] + (sown[crop] ?? 0);
      const dry = state.store[item.replace('lua', 'thoc') as Item] ?? 0;
      const short = Math.max(0, (need[item] ?? 0) - raw);
      const pace = seasons[seasonOf(state)] ?? 1;
      const score =
        (((ITEMS[item].price * 3) / grow) * pace +
          short * 0.05 +
          (crop === plot.crop ? -0.1 : 0.1)) /
        (1 + (raw + dry) / cap(state));
      if (score > top) {
        top = score;
        best = crop;
      }
    }
    sown[best] = (sown[best] ?? 0) + 8;
    if (plot.plan !== best) inputs.push({ act: 'plan', plot: i, crop: best });
  }
}

function staff(state: State, need: Record<string, number>, inputs: Input[]) {
  for (const id of STATION_IDS) {
    const works = state.works[id];
    if (!works || works.done >= 0) continue;
    let best: RecipeId | null = null;
    let top = 0;
    for (const r of recipesOf(state, id)) {
      const { takes, time }: Recipe = RECIPES[r];
      if (entries(takes).some(([i, n]) => state.store[i] < n)) continue;
      const main = mainOf(r);
      if (state.store[main] >= cap(state)) continue;
      const short = (need[main] ?? 0) - state.store[main];
      const { makes }: Recipe = RECIPES[r];
      const gain =
        entries(makes).reduce((s, [i, n]) => s + worth(state, i) * n, 0) -
        entries(takes).reduce((s, [i, n]) => s + worth(state, i) * n, 0);
      const score = (gain / time) * (short > 0 ? 6 : 1) * (1.3 - state.store[main] / cap(state));
      if (score > top) {
        top = score;
        best = r;
      }
    }
    if (best && best !== works.recipe) inputs.push({ act: 'recipe', station: id, recipe: best });
  }
  const field = Math.max(1, Math.ceil(state.plots.length / 5));
  for (const id of STATION_IDS) {
    const works = state.works[id];
    if (!works || STATIONS[id].alone) continue;
    const idle = haltOf(state, id);
    if (idle === 'takes' && works.crew > 0 && state.hands.length < field)
      inputs.push({ act: 'post', station: id, by: -1 });
    else if (
      (idle === 'crew' || (idle === null && works.crew < WORKS.crew - 1)) &&
      state.hands.length > field
    ) {
      inputs.push({ act: 'post', station: id, by: 1 });
      return;
    }
  }
}

/** What an upgrade is worth to this player, against its price. */
const LIKES: Partial<Record<string, number>> = { giong: 2.5, bien: 2.5, kho: 1.5, so: 3, tay: 2 };

function spend(state: State, inputs: Input[]) {
  const offers: [number, number, Input][] = [];
  const offer = (cost: number, like: number, input: Input) =>
    offers.push([cost / like, cost, input]);
  if (state.plots.length < FIELD.plots) offer(landCost(state), 2.5, { act: 'land' });
  if (state.level >= 2 && state.crew < 14) offer(hireCost(state), 2.5, { act: 'hire' });
  for (const id of STATION_IDS) {
    if (STATIONS[id].level > state.level) continue;
    const works = state.works[id];
    if (!works) offer(buildCost(state, id), 8, { act: 'build', station: id });
    else if (works.level < WORKS.top) offer(buildCost(state, id), 2, { act: 'raise', station: id });
  }
  for (const id of UPGRADE_IDS) {
    if (UPGRADES[id].level > state.level || up(state, id) >= UPGRADES[id].max) continue;
    offer(upgradeCost(state, id), LIKES[id] ?? 1, { act: 'upgrade', id });
  }
  offers.sort((a, b) => a[0] - b[0]);
  const first = offers[0];
  if (first && state.cash >= first[1] * 1.05) inputs.push(first[2]);
}

function market(state: State, need: Record<string, number>, inputs: Input[]) {
  for (const item of state.known) {
    const feeds = STATION_IDS.some(
      (id) =>
        state.works[id] && recipesOf(state, id).some((r) => item in (RECIPES[r] as Recipe).takes),
    );
    const hold = Math.max(
      (need[item] ?? 0) * 1.1,
      feeds ? cap(state) * 0.55 : canMake(state, item) ? cap(state) * 0.25 : 0,
    );
    const spare = Math.floor(state.store[item] - (item === 'rom' ? 20 : hold));
    if (spare < 2) continue;
    const full = state.store[item] >= cap(state) * 0.9;
    if (state.market[item] < 0.6 && !full) continue;
    const n = Math.max(1, Math.ceil(spare / 2));
    if (quote(state, item, n).cash > 0) inputs.push({ act: 'sell', item, count: n });
  }
}
