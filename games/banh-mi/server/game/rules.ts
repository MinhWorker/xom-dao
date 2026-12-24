/** Xe Bánh Mì's run: one deterministic tick of the shops, the regulars and the street. */
import { random } from '@xomdao/solo';
import { FILL_IDS, GOALS, PERKS, UPGRADES } from './content.js';
import { guestStep, serve } from './guests.js';
import { type Emit, type Input, type State, TICK_RATE } from './model.js';
import { COMBO_MASKS, combosIn, size } from './sandwich.js';
import {
  cook,
  count,
  earn,
  fillCost,
  gift,
  grow,
  hire,
  income,
  lay,
  manage,
  newShop,
  no,
  open,
  perk,
  perkCost,
  raise,
  reach,
  slots,
  up,
  upgradeCost,
  work,
  worth,
} from './shops.js';
import { AWAY, FRANCHISE, GOAL, GUEST, SHOP, VAN } from './tuning.js';

const DT = 1 / TICK_RATE;
/** Bơ and dưa leo, as a mask. */
const FIRST_FILLS = 3;
/** Sandwiches remembered as tasted. */
const MEMORY = 80;

export function newRun(seed: number): State {
  const state: State = {
    rng: seed | 0,
    cash: 0,
    run: 0,
    all: 0,
    shops: [],
    fills: FIRST_FILLS,
    book: [],
    hints: {},
    tried: [],
    ups: {},
    hearts: {},
    guest: null,
    nextGuest: GUEST.first,
    last: null,
    serial: 0,
    van: 0,
    nextVan: VAN.first,
    rush: null,
    breath: SHOP.taps,
    goal: 0,
    counts: { tiem: 1, nhan: 2 },
    marks: 0,
    allMarks: 0,
    perks: {},
    auto: { tu: true, bep: true },
    clock: 0,
    away: null,
  };
  state.shops.push(newShop(state, 0));
  return state;
}

/** Newton's way to the cube root: `Math.cbrt` differs between browsers. */
function cubeRoot(x: number) {
  if (x <= 0) return 0;
  let root = 1;
  while (root * root * root < x) root *= 2;
  for (let i = 0; i < 40; i++) root = (2 * root + x / (root * root)) / 3;
  return root;
}

/** The sixth root, which squeezes a run's enormous takings into numbers to count in. */
export const squeeze = (cash: number) => Math.sqrt(cubeRoot(cash));

/** Marks a franchising would give now. */
export function marksFor(state: State) {
  const root = squeeze(state.run / FRANCHISE.first);
  return root < 1 ? 0 : Math.floor(root * FRANCHISE.marks * (1 + gift(state, 'dau')));
}

export const goalAt = (state: State) => {
  const goal = GOALS[state.goal];
  return goal ? Math.min(goal.need, state.counts[goal.count] ?? 0) : 0;
};
export const goalDone = (state: State) => {
  const goal = GOALS[state.goal];
  return goal !== undefined && goalAt(state) >= goal.need;
};
export const goalPays = (state: State) => worth(state, GOAL.pays, GOAL.sells);

/** Whether a sandwich can be made with what the player has. */
const can = (state: State, menu: number) =>
  menu > 0 && (menu & ~state.fills) === 0 && size(menu) <= slots(state);

/** Tastes a sandwich: writes down the recipes in it, and feels whether another is close. */
function taste(state: State, menu: number, emit: Emit, quiet = false) {
  const inside = combosIn(menu);
  const found = inside.filter((i) => !state.book.includes(i));
  state.book.push(...found);
  reach(state, 'mon', state.book.length);
  reach(state, 'chong', inside.length);
  if (!state.tried.includes(menu)) {
    state.tried.push(menu);
    if (state.tried.length > MEMORY) state.tried.shift();
  }
  let near: 'no' | 'have' | 'lack' = 'no';
  for (const [i, need] of COMBO_MASKS.entries()) {
    const lacks = need & ~menu;
    // Two fillings are always one away from a pair, which would say nothing.
    if (size(need) < 3 || size(lacks) !== 1 || state.book.includes(i)) continue;
    if (lacks & state.fills) near = 'have';
    else if (near === 'no') near = 'lack';
  }
  if (found.length) cook(state);
  if (!quiet || found.length) emit({ kind: 'tasted', menu, found, near });
}

/** Sells the whole chain's name: a new cart, with what is learnt, loved and stamped kept. */
function franchise(state: State, emit: Emit) {
  const marks = marksFor(state);
  if (!marks) return;
  const { all, book, hints, tried, hearts, last, serial, goal, counts, perks, auto } = state;
  const kept = { all, book, hints, tried, hearts, last, serial, goal, counts, perks, auto };
  const stamps = { marks: state.marks + marks, allMarks: state.allMarks + marks };
  Object.assign(state, newRun(state.rng), kept, stamps);
  settle(state);
  count(state, 'nhuong');
  emit({ kind: 'franchise', marks });
}

/** What the perks give a cart that has just set out. */
function settle(state: State) {
  for (let i = 0; i < 4 * perk(state, 'nhan'); i++) if (FILL_IDS[i]) state.fills |= 1 << i;
  if (perk(state, 'von')) state.cash = Math.max(state.cash, grow(50, 10, perk(state, 'von')));
  for (const [place, shop] of state.shops.entries()) if (place < perk(state, 'tho')) shop.crew = 3;
  cook(state);
}

function act(state: State, input: Input, emit: Emit) {
  switch (input.act) {
    case 'tap': {
      const shop = state.shops[input.place];
      if (!shop || state.breath < 1) return;
      state.breath--;
      emit({ kind: 'tap', place: input.place, step: Math.min(2, Math.floor(shop.done * 3)) });
      const hand =
        SHOP.tap *
        grow(1 + gift(state, 'tay'), 1.5, up(state, 'dao')) *
        (state.rush?.kind === 'tay' ? VAN.tapTimes : 1);
      return work(state, input.place, hand, true, emit);
    }
    case 'level':
      return raise(state, input.place, input.count, emit);
    case 'crew':
      return hire(state, input.place, emit);
    case 'line':
      return lay(state, input.place, emit);
    case 'open':
      return open(state, emit);
    case 'fill': {
      const mask = 1 << FILL_IDS.indexOf(input.id);
      if (state.fills & mask) return;
      const cost = fillCost(state, input.id);
      if (state.cash < cost) return no(emit, 'Chưa đủ tiền');
      state.cash -= cost;
      state.fills |= mask;
      reach(state, 'nhan', size(state.fills));
      cook(state);
      emit({ kind: 'bought', what: 'fill' });
      return;
    }
    case 'taste':
      if (can(state, input.menu)) taste(state, input.menu, emit);
      return;
    case 'menu': {
      const shop = state.shops[input.place];
      if (!shop || !can(state, input.menu)) return;
      taste(state, input.menu, emit, true);
      shop.menu = input.menu;
      emit({ kind: 'menu', place: input.place });
      return;
    }
    case 'serve':
      if (state.guest?.id !== input.guest || !can(state, input.menu)) return;
      serve(state, input.menu, emit);
      return taste(state, input.menu, emit, true);
    case 'van': {
      if (state.van <= 0) return;
      state.van = 0;
      state.nextVan = vanGap(state);
      count(state, 'loa');
      const roll = random(state);
      if (roll < 0.25) {
        const cash = worth(state, VAN.gift, 15);
        earn(state, cash);
        emit({ kind: 'rush', what: 'sop', cash });
        return;
      }
      const what = roll < 0.75 ? 'dong' : 'tay';
      state.rush = { kind: what, left: VAN.rush * (1 + gift(state, 'loa')) };
      emit({ kind: 'rush', what, cash: 0 });
      return;
    }
    case 'upgrade': {
      if (up(state, input.id) >= UPGRADES[input.id].max) return;
      const cost = upgradeCost(state, input.id);
      if (state.cash < cost) return no(emit, 'Chưa đủ tiền');
      state.cash -= cost;
      state.ups[input.id] = up(state, input.id) + 1;
      if (input.id === 'o') cook(state);
      emit({ kind: 'bought', what: 'upgrade' });
      return;
    }
    case 'goal': {
      if (!goalDone(state)) return;
      const cash = goalPays(state);
      state.goal++;
      earn(state, cash);
      emit({ kind: 'goal', cash });
      return;
    }
    case 'franchise':
      return franchise(state, emit);
    case 'perk': {
      const cost = perkCost(state, input.id);
      if (perk(state, input.id) >= PERKS[input.id].max) return;
      if (state.marks < cost) return no(emit, 'Chưa đủ dấu son');
      state.marks -= cost;
      state.perks[input.id] = perk(state, input.id) + 1;
      settle(state);
      emit({ kind: 'bought', what: 'perk' });
      return;
    }
    case 'auto':
      state.auto[input.id] = input.on;
      if (input.on) cook(state);
      return;
    case 'back':
      state.away = null;
  }
}

const vanGap = (state: State) => VAN.gap / (1 + 0.25 * up(state, 'loa'));

function vanStep(state: State, emit: Emit) {
  if (state.rush) {
    state.rush.left -= DT;
    if (state.rush.left <= 0) state.rush = null;
    return;
  }
  if (state.van > 0) {
    state.van -= DT;
    if (state.van > 0) return;
    state.van = 0;
    state.nextVan = vanGap(state) / 2;
    return;
  }
  state.nextVan -= DT;
  if (state.nextVan > 0) return;
  state.van = VAN.stays;
  emit({ kind: 'van' });
}

export function step(state: State, inputs: readonly Input[], emit: Emit) {
  for (const input of inputs) act(state, input, emit);
  state.breath = Math.min(SHOP.taps, state.breath + SHOP.taps * DT);
  for (let place = 0; place < state.shops.length; place++) work(state, place, DT, false, emit);
  guestStep(state, DT, emit);
  vanStep(state, emit);
  state.clock += DT;
  if (state.clock >= 1 - 1e-6) {
    state.clock = 0;
    manage(state);
  }
}

/** What the shops earned while the player was away: a share of their takings. */
export function goneFor(state: State, seconds: number) {
  if (seconds < AWAY.least) return;
  const nights = perk(state, 'dem');
  const time = Math.min(seconds, (AWAY.hours + 4 * nights) * 3600);
  const cash = income(state) * time * (AWAY.share + 0.15 * nights + gift(state, 'vang'));
  if (cash <= 0) return;
  earn(state, cash);
  state.away = { seconds, cash: cash + (state.away?.cash ?? 0) };
}
