/** Selling: the market, whose prices sag as you sell, and the orders that build the name. */
import { pick, random, randomInt } from '@xomdao/solo';
import {
  type Bag,
  CROP_IDS,
  CROPS,
  CUSTOMER_IDS,
  CUSTOMERS,
  type Customer,
  type CustomerId,
  FEASTS,
  ITEM_IDS,
  ITEMS,
  type Item,
  RECIPE_IDS,
  RECIPES,
} from './content.js';
import { cap, count, earn, fameFor, grow, no, perk, seasonOf, up, worth } from './house.js';
import { type Emit, type Order, type State, TICK_RATE } from './model.js';
import { DAY, MARKET, ORDERS, SEASON_DAYS } from './tuning.js';

const DT = 1 / TICK_RATE;

/** How much one sale lowers a price: less for cheap goods, with more stalls and a bigger name. */
function dent(state: State, item: Item): number {
  let depth = MARKET.depth * (1 + MARKET.deeper * (state.level - 1));
  for (let i = up(state, 'sap'); i > 0; i--) depth *= 1.4;
  const { price } = ITEMS[item];
  // A hundred thousand's worth sags the price as much, whatever is sold.
  return Math.sqrt(price / 6) / depth;
}

/** What `n` of a good bring now, and the price left after. */
export function quote(state: State, item: Item, n: number): { cash: number; after: number } {
  const now = state.market[item];
  const by = dent(state, item);
  const falling = Math.min(n, Math.max(0, Math.floor((now - MARKET.floor) / by)));
  const after = falling < n ? Math.min(now, MARKET.floor) : now - by * falling;
  const sum = falling * now - (by * falling * (falling - 1)) / 2 + (n - falling) * after;
  return { cash: sum * worth(state, item), after };
}

export function sell(state: State, item: Item, n: number, auto: boolean, emit: Emit) {
  const sold = Math.min(n, state.store[item]);
  if (sold <= 0) return;
  const { cash, after } = quote(state, item, sold);
  state.store[item] -= sold;
  state.market[item] = after;
  earn(state, cash);
  count(state, 'ban', sold);
  emit({ kind: 'sold', item, count: sold, cash, auto });
}

/** Sells what is over the player's mark, a few at a time and only at a fair price. */
function shop(state: State, emit: Emit) {
  if (!up(state, 'co-hang')) return;
  for (const [item, keep] of Object.entries(state.keep) as [Item, number][]) {
    const spare = state.store[item] - keep;
    if (spare <= 0) continue;
    const crowded = state.store[item] >= cap(state);
    if (state.market[item] < 0.75 && !crowded) continue;
    sell(state, item, Math.max(1, Math.ceil(spare / 4)), true, emit);
  }
}

/** Whether the farm can bring forth a good: its crop is known, or a workshop it has makes it. */
export function canMake(state: State, item: Item): boolean {
  if (CROP_IDS.some((c) => CROPS[c].item === item)) {
    return CROP_IDS.some((c) => CROPS[c].item === item && CROPS[c].level <= state.level);
  }
  return RECIPE_IDS.some((r) => {
    const recipe = RECIPES[r];
    return (
      item in recipe.makes &&
      recipe.level <= state.level &&
      state.works[recipe.station] !== undefined &&
      (Object.keys(recipe.takes) as Item[]).every((i) => i === item || canMake(state, i))
    );
  });
}

/** What an order of this level is worth at market prices. */
export function orderWorth(level: number): number {
  const early = Math.min(level, ORDERS.late) - 1;
  return grow(
    grow(ORDERS.worth, ORDERS.rise, early),
    ORDERS.lateRise,
    Math.min(20, Math.max(0, level - ORDERS.late)),
  );
}

export const loyalty = (state: State, id: CustomerId) =>
  Math.min(ORDERS.loyalTop, Math.floor((state.loyal[id] ?? 0) / 2));

/** Splits `value` over some of the goods, each in a whole number the store can hold. */
function basket(state: State, goods: Item[], lines: number, value: number): Bag {
  const wants: Bag = {};
  const most = Math.floor(cap(state) * 0.8);
  const left = [...goods];
  for (let i = 0; i < lines && left.length; i++) {
    const [item] = left.splice(randomInt(state, left.length), 1);
    if (!item) break;
    const n = value / lines / ITEMS[item].price;
    const nice = n > 30 ? Math.round(n / 5) * 5 : Math.round(n);
    wants[item] = Math.max(1, Math.min(most, nice));
  }
  return wants;
}

const worthOf = (state: State, wants: Bag) =>
  (Object.entries(wants) as [Item, number][]).reduce((sum, [i, n]) => sum + worth(state, i) * n, 0);
const plainValue = (wants: Bag) =>
  (Object.entries(wants) as [Item, number][]).reduce((sum, [i, n]) => sum + ITEMS[i].price * n, 0);

/** Fame grows with the root of what an order is worth, so dear goods do not swamp the levels. */
const fameOf = (state: State, value: number) =>
  Math.max(1, Math.round(1.7 * Math.sqrt(value) * (1 + 0.15 * perk(state, 'khach'))));

function newOrder(state: State, emit: Emit) {
  const callers = CUSTOMER_IDS.filter(
    (id) =>
      CUSTOMERS[id].level <= state.level &&
      !state.orders.some((o) => o.from === id) &&
      CUSTOMERS[id].wants.some((i) => canMake(state, i)),
  );
  if (!callers.length) return;
  // The newest customers call more often.
  const from = random(state) < 0.35 ? (callers.at(-1) as CustomerId) : pick(state, callers);
  const customer: Customer = CUSTOMERS[from];
  let goods = customer.wants.filter((i) => canMake(state, i));
  // A farm that makes dearer things is asked for the plain ones less.
  if (goods.length > 2) {
    const mid = [...goods].sort((a, b) => ITEMS[a].price - ITEMS[b].price)[0] as Item;
    if (random(state) < 0.7) goods = goods.filter((i) => i !== mid);
  }
  const lines = Math.min(goods.length, 1 + (state.level > 2 ? randomInt(state, 3) : 0));
  const size = 0.65 + random(state) * 0.8;
  const wants = basket(state, goods, lines, orderWorth(state.level) * size);
  const wait = ORDERS.wait * customer.waits * (0.85 + 0.3 * lines) * (1 + 0.25 * up(state, 'xe'));
  const pays = customer.pays + ORDERS.loyal * loyalty(state, from);
  state.orders.push({
    id: ++state.serial,
    from,
    wants,
    cash: Math.ceil(worthOf(state, wants) * pays),
    fame: fameOf(state, plainValue(wants)),
    left: wait,
    wait,
  });
  emit({ kind: 'order', order: state.serial });
}

/** At a season's start its feast sends one great order, open until the season ends. */
export function newFeast(state: State, emit: Emit) {
  state.orders = state.orders.filter((o) => typeof o.from !== 'number');
  if (state.level < ORDERS.feastLevel) return;
  const season = seasonOf(state);
  const goods = FEASTS[season]?.wants.filter((i) => canMake(state, i)) ?? [];
  if (!goods.length) return;
  const wants = basket(
    state,
    goods,
    Math.min(3, goods.length),
    orderWorth(state.level) * ORDERS.feast,
  );
  const wait = SEASON_DAYS * DAY;
  state.orders.unshift({
    id: ++state.serial,
    from: season,
    wants,
    cash: Math.ceil(worthOf(state, wants) * ORDERS.feastPays),
    fame: 2 * fameOf(state, plainValue(wants)),
    left: wait,
    wait,
  });
  emit({ kind: 'order', order: state.serial });
}

export const enough = (state: State, order: Order) =>
  (Object.entries(order.wants) as [Item, number][]).every(([i, n]) => state.store[i] >= n);

export function deliver(state: State, id: number, emit: Emit) {
  const order = state.orders.find((o) => o.id === id);
  if (!order) return;
  if (!enough(state, order)) return no(emit, 'Chưa đủ hàng');
  for (const [item, n] of Object.entries(order.wants) as [Item, number][]) state.store[item] -= n;
  state.orders = state.orders.filter((o) => o !== order);
  earn(state, order.cash);
  count(state, 'giao');
  if (typeof order.from === 'number') count(state, 'le');
  else state.loyal[order.from] = (state.loyal[order.from] ?? 0) + 1;
  const { from, wants: goods, cash, fame } = order;
  emit({ kind: 'delivered', order: id, from, goods, cash, fame });
  addFame(state, order.fame, emit);
}

function addFame(state: State, fame: number, emit: Emit) {
  state.fame += fame;
  state.allFame += fame;
  while (state.fame >= fameFor(state.level + 1)) {
    state.level++;
    emit({ kind: 'level', level: state.level });
  }
}

/** Turns an order down: its place stays empty a while. */
export function refuse(state: State, id: number) {
  if (state.orders.some((o) => o.id === id && typeof o.from === 'number')) return;
  const before = state.orders.length;
  state.orders = state.orders.filter((o) => o.id !== id);
  if (state.orders.length < before) state.next = Math.max(state.next, ORDERS.gap);
}

export const slotsOf = (state: State) => ORDERS.slots + up(state, 'so');

export function tradeStep(state: State, emit: Emit) {
  const heal = (DT * (1 + 0.1 * up(state, 'sap'))) / MARKET.recover;
  for (const item of state.known) {
    if (state.market[item] < 1) state.market[item] = Math.min(1, state.market[item] + heal);
  }
  for (const order of state.orders) order.left -= DT;
  const late = state.orders.filter((o) => o.left <= 0);
  if (late.length) {
    state.orders = state.orders.filter((o) => o.left > 0);
    for (const o of late) emit({ kind: 'lost', order: o.id, from: o.from });
  }
  // Nobody comes before the first harvest is in.
  if (!state.known.length) return;
  const open = state.orders.filter((o) => typeof o.from !== 'number').length;
  if (open < slotsOf(state)) {
    state.next -= DT;
    if (state.next <= 0) {
      newOrder(state, emit);
      state.next = ORDERS.gap * (0.7 + 0.6 * random(state));
    }
  }
}

/** Once a second: what sells and goes out by itself. */
export function tradeSecond(state: State, emit: Emit) {
  if (up(state, 'giao-hang')) {
    const ready = state.orders.find((o) => enough(state, o));
    if (ready) deliver(state, ready.id, emit);
  }
  shop(state, emit);
}

/** Now and then one of the things the farm makes comes into fashion for a day. */
export function newFashion(state: State) {
  const goods = ITEM_IDS.filter((i) => state.known.includes(i) && ITEMS[i].price >= 3);
  state.hot = goods.length > 2 && random(state) < 0.5 ? pick(state, goods) : null;
}
