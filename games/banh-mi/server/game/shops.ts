/** The shops: what they cost, how fast they work and what they earn. */
import {
  FILLINGS,
  type FillId,
  GIFTS,
  type Gift,
  PERKS,
  type PerkId,
  PLACES,
  REGULAR_IDS,
  REGULARS,
  UPGRADES,
  type UpgradeId,
} from './content.js';
import type { Emit, Shop, State } from './model.js';
import { bestFor, good } from './sandwich.js';
import { FRANCHISE, SHOP, TASTE, VAN } from './tuning.js';

/** `first`, made `rise` times as much `n` times over (`Math.pow` differs between browsers). */
export function grow(first: number, rise: number, n: number) {
  let x = first;
  for (let i = 0; i < n; i++) x *= rise;
  return x;
}

/** A price with three figures that count. */
export function tidy(x: number) {
  let unit = 1;
  while (x / unit >= 1000) unit *= 10;
  return Math.ceil(x / unit - 1e-9) * unit;
}

export const up = (state: State, id: UpgradeId) => state.ups[id] ?? 0;
export const perk = (state: State, id: PerkId) => state.perks[id] ?? 0;

export const count = (state: State, what: string, n = 1) => {
  state.counts[what] = (state.counts[what] ?? 0) + n;
};
/** For counts of how far something ever got. */
export const reach = (state: State, what: string, n: number) => {
  state.counts[what] = Math.max(state.counts[what] ?? 0, n);
};

/** What all hearts of the regulars that give this add up to. */
export function gift(state: State, id: Gift) {
  let hearts = 0;
  for (const who of REGULAR_IDS) if (REGULARS[who].gift === id) hearts += state.hearts[who] ?? 0;
  return hearts * GIFTS[id].each;
}

export const slots = (state: State) => TASTE.slots + up(state, 'o') + perk(state, 'dai');

export const no = (emit: Emit, why: string) => emit({ kind: 'no', why });

/** What makes every sandwich everywhere dearer. */
export const priceTimes = (state: State) =>
  (1 + (TASTE.known + gift(state, 'mon')) * state.book.length) *
  (1 + gift(state, 'gia')) *
  (1 + FRANCHISE.each * state.allMarks) *
  grow(grow(1, 1.3, up(state, 'bang')), 2, perk(state, 'tieng'));

export const speedTimes = (state: State, shop: Shop) =>
  (1 + gift(state, 'nhanh')) *
  grow(grow(1, 1.15, up(state, 'than')), 1.5, perk(state, 'lo')) *
  SHOP.lines.reduce((times, line, i) => (shop.line > i ? times * line.times : times), 1);

/** How many times the shop has doubled its sales, and the next count of counters that does. */
export function doubled(level: number) {
  let n = 0;
  while (n < SHOP.marks.length && level >= (SHOP.marks[n] as number)) n++;
  return n;
}

/** What one sandwich costs the customer at a place. */
export const onePrice = (state: State, place: number, menu: number) =>
  (PLACES[place]?.price ?? 0) * good(menu, place) * priceTimes(state);

/** What a round of a shop brings. */
export const roundCash = (state: State, place: number) => {
  const shop = state.shops[place];
  return shop ? onePrice(state, place, shop.menu) * grow(shop.level, 2, doubled(shop.level)) : 0;
};

export const roundTime = (state: State, place: number) => {
  const shop = state.shops[place];
  return (PLACES[place]?.time ?? 1) / (shop ? speedTimes(state, shop) : 1);
};

/** What a shop with all its hands makes a second, unhelped. */
export const shopIncome = (state: State, place: number) =>
  (state.shops[place]?.crew ?? 0) >= 3 ? roundCash(state, place) / roundTime(state, place) : 0;

export const income = (state: State) =>
  state.shops.reduce((sum, _, place) => sum + shopIncome(state, place), 0);

export function earn(state: State, cash: number) {
  state.cash += cash;
  state.run += cash;
  state.all += cash;
}

/** What a gift worth so many seconds' takings comes to; before there are any, so many rounds by hand. */
export function worth(state: State, seconds: number, rounds: number) {
  const now = income(state);
  return now > 0 ? now * seconds : rounds * roundCash(state, 0);
}

/** The price of `n` more counters. */
export function levelCost(state: State, place: number, n: number) {
  const at = PLACES[place];
  const shop = state.shops[place];
  if (!at || !shop) return 0;
  const off = 1 - gift(state, 'quay');
  let cost = grow(at.cost * off, at.rise, shop.level);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += cost;
    cost *= at.rise;
  }
  return sum;
}

/** How many more counters the money buys, at most `n`. */
export function affordable(state: State, place: number, n: number) {
  const at = PLACES[place];
  const shop = state.shops[place];
  if (!at || !shop) return 0;
  let cost = grow(at.cost * (1 - gift(state, 'quay')), at.rise, shop.level);
  let left = state.cash;
  let bought = 0;
  while (bought < n && shop.level + bought < SHOP.most && cost <= left) {
    left -= cost;
    cost *= at.rise;
    bought++;
  }
  return bought;
}

export const crewCost = (state: State, place: number) =>
  (PLACES[place]?.cost ?? 0) * (SHOP.crew[state.shops[place]?.crew ?? 0] ?? 0);
export const lineCost = (state: State, place: number) =>
  (PLACES[place]?.cost ?? 0) * (SHOP.lines[state.shops[place]?.line ?? 0]?.cost ?? 0);
export const openCost = (state: State) => PLACES[state.shops.length]?.cost ?? 0;
export const fillCost = (state: State, id: FillId) =>
  tidy(FILLINGS[id].cost * (1 - gift(state, 'nhan')));
export const upgradeCost = (state: State, id: UpgradeId) =>
  tidy(grow(UPGRADES[id].cost, UPGRADES[id].rise, up(state, id)));
export const perkCost = (state: State, id: PerkId) =>
  Math.round(grow(PERKS[id].cost, PERKS[id].rise, perk(state, id)));

export function newShop(state: State, place: number): Shop {
  const crew = place < perk(state, 'tho') ? 3 : 0;
  const menu = state.shops.at(-1)?.menu ?? 3;
  return { level: 1, crew, line: 0, done: 0, menu };
}

/** The chef looks over every menu again. */
export function cook(state: State) {
  if (!perk(state, 'bep') || !state.auto.bep) return;
  for (const [place, shop] of state.shops.entries()) {
    const best = bestFor(place, state.fills, slots(state), state.book);
    if (good(best, place) > good(shop.menu, place)) shop.menu = best;
  }
}

function spend(state: State, cost: number, emit: Emit) {
  if (state.cash < cost) {
    no(emit, 'Chưa đủ tiền');
    return false;
  }
  state.cash -= cost;
  return true;
}

export function raise(state: State, place: number, n: number, emit: Emit) {
  const shop = state.shops[place];
  if (!shop || shop.level >= SHOP.most) return;
  const many = affordable(state, place, n);
  if (!many) return no(emit, 'Chưa đủ tiền');
  const before = doubled(shop.level);
  state.cash = Math.max(0, state.cash - levelCost(state, place, many));
  shop.level += many;
  reach(state, 'quay', shop.level);
  emit({ kind: 'bought', what: 'level' });
  if (doubled(shop.level) > before) emit({ kind: 'mark', place, level: shop.level });
}

export function hire(state: State, place: number, emit: Emit) {
  const shop = state.shops[place];
  if (!shop || shop.crew >= 3 || !spend(state, crewCost(state, place), emit)) return;
  shop.crew++;
  reach(state, 'tho', shop.crew);
  if (shop.crew === 3) count(state, 'du-tho');
  emit({ kind: 'hired', place, crew: shop.crew });
}

export function lay(state: State, place: number, emit: Emit) {
  const shop = state.shops[place];
  const next = shop && SHOP.lines[shop.line];
  if (!shop || !next) return;
  if (shop.level < next.at) return no(emit, `Cần ${next.at} quầy`);
  if (!spend(state, lineCost(state, place), emit)) return;
  shop.line++;
  count(state, 'chuyen');
  emit({ kind: 'line', place, line: shop.line });
}

export function open(state: State, emit: Emit) {
  const place = state.shops.length;
  if (place >= PLACES.length || !spend(state, openCost(state), emit)) return;
  state.shops.push(newShop(state, place));
  reach(state, 'tiem', state.shops.length);
  cook(state);
  emit({ kind: 'opened', place });
}

/** The manager's second: hires, lays belts and opens counters with money to spare. */
export function manage(state: State) {
  if (!perk(state, 'tu') || !state.auto.tu) return;
  const quiet: Emit = () => {};
  for (let place = state.shops.length - 1; place >= 0; place--) {
    const shop = state.shops[place] as Shop;
    if (shop.crew < 3 && crewCost(state, place) <= state.cash * 0.5) hire(state, place, quiet);
    const line = SHOP.lines[shop.line];
    if (line && shop.level >= line.at && lineCost(state, place) <= state.cash * 0.3)
      lay(state, place, quiet);
    for (let i = 0; i < 5; i++) {
      if (shop.level >= SHOP.most || levelCost(state, place, 1) > state.cash * 0.1) break;
      raise(state, place, 1, quiet);
    }
  }
}

function sell(state: State, place: number, rounds: number, emit: Emit) {
  const rush = state.rush?.kind === 'dong' ? VAN.times : 1;
  const cash = roundCash(state, place) * rounds * rush;
  earn(state, cash);
  count(state, 'ban', (state.shops[place]?.level ?? 0) * rounds);
  emit({ kind: 'sold', place, cash });
}

/** Moves a shop's round on by `seconds` of work; with no hand for a step it stops there. */
export function work(state: State, place: number, seconds: number, byHand: boolean, emit: Emit) {
  const shop = state.shops[place];
  if (!shop) return;
  const more = seconds / roundTime(state, place);
  if (byHand || shop.crew >= 3) shop.done += more;
  else {
    const stop = shop.crew / 3;
    if (shop.done < stop) shop.done = Math.min(stop, shop.done + more);
  }
  if (shop.done < 1 - 1e-9) return;
  const rounds = Math.floor(shop.done + 1e-9);
  shop.done = Math.max(0, shop.done - rounds);
  sell(state, place, rounds, emit);
}
