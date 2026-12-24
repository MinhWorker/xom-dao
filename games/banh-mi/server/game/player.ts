/** The computer at Xe Bánh Mì: plays `?demo&auto` and the balance simulator, sensibly but not cleverly. */
import { COMBOS, FILL_IDS, PERK_IDS, PERKS, PLACES, UPGRADE_IDS, UPGRADES } from './content.js';
import { grants } from './guests.js';
import type { Input, State } from './model.js';
import { goalDone, marksFor } from './rules.js';
import { bestFor, COMBO_MASKS, good, size } from './sandwich.js';
import {
  crewCost,
  doubled,
  fillCost,
  income,
  levelCost,
  lineCost,
  onePrice,
  openCost,
  perk,
  perkCost,
  roundCash,
  roundTime,
  slots,
  up,
  upgradeCost,
} from './shops.js';
import { SHOP } from './tuning.js';

/** A recipe it could make now and has not found, as a sandwich to taste. */
export function guess(state: State): Input | null {
  const open = COMBOS.findIndex((_, i) => {
    const need = COMBO_MASKS[i] as number;
    return !state.book.includes(i) && !(need & ~state.fills) && size(need) <= slots(state);
  });
  return open < 0 ? null : { act: 'taste', menu: COMBO_MASKS[open] as number };
}

/** A sandwich for the regular waiting, looked for among random ones. */
export function treat(state: State, roll: () => number): Input | null {
  const { guest } = state;
  if (!guest) return null;
  const mine = FILL_IDS.flatMap((_, i) => (state.fills & (1 << i) ? [1 << i] : []));
  for (let t = 0; t < 300; t++) {
    let menu = 0;
    const n = 1 + Math.floor(roll() * slots(state));
    for (let i = 0; i < n; i++) menu |= mine[Math.floor(roll() * mine.length)] ?? 0;
    if (guest.wishes.every((wish) => grants(state, wish, menu)))
      return { act: 'serve', guest: guest.id, menu };
  }
  return null;
}

/** Taps: at the shop that lacks hands, else at the best one. */
export function hands(state: State): Input {
  const idle = state.shops.findLastIndex((shop) => shop.crew < 3);
  return { act: 'tap', place: idle >= 0 ? idle : state.shops.length - 1 };
}

/** What the menus were last looked over for. */
let looked = '';

/** Purchases and menus, made every second or so. */
export function decide(state: State): Input[] {
  if (goalDone(state)) return [{ act: 'goal' }];
  if (state.van > 0) return [{ act: 'van' }];
  for (const id of PERK_IDS)
    if (perk(state, id) < PERKS[id].max && state.marks >= perkCost(state, id))
      return [{ act: 'perk', id }];
  const now = `${state.fills}/${slots(state)}/${state.book.length}/${state.shops.length}`;
  for (const [place, shop] of now === looked ? [] : state.shops.entries()) {
    const best = bestFor(place, state.fills, slots(state), state.book);
    if (good(best, place) > good(shop.menu, place) * 1.01)
      return [{ act: 'menu', place, menu: best }];
  }
  looked = now;
  const offers: [payback: number, cost: number, input: Input][] = [];
  const offer = (cost: number, gain: number, input: Input) =>
    offers.push([cost / Math.max(1e-9, gain), cost, input]);
  const all = Math.max(2, income(state));
  for (const [place, shop] of state.shops.entries()) {
    const full = roundCash(state, place) / roundTime(state, place);
    if (shop.crew < 3) offer(crewCost(state, place), full / 2, { act: 'crew', place });
    const line = SHOP.lines[shop.line];
    if (line && shop.level >= line.at) offer(lineCost(state, place), full, { act: 'line', place });
    if (shop.level >= SHOP.most) continue;
    const mark = SHOP.marks[doubled(shop.level)] ?? SHOP.most;
    const level: Input = { act: 'level', place, count: 1 };
    const cost = levelCost(state, place, 1);
    offer(cost, full / shop.level, level);
    const far = mark - shop.level;
    const gain = full * ((2 * mark) / shop.level - 1);
    if (far > 0) offers.push([levelCost(state, place, far) / gain, cost, level]);
  }
  const next = state.shops.length;
  const from = PLACES[next];
  if (from) {
    const best = onePrice(state, next, state.shops.at(-1)?.menu ?? 0) / from.time;
    offer(openCost(state), best * 10, { act: 'open' });
  }
  const gains = { o: 0.6, dao: 0.02, than: 0.15, bang: 0.3, loa: 0.05, ghe: 0.05 };
  for (const id of UPGRADE_IDS)
    if (up(state, id) < UPGRADES[id].max)
      offer(upgradeCost(state, id), all * gains[id], { act: 'upgrade', id });
  const fill = FILL_IDS.find((_, i) => !(state.fills & (1 << i)));
  if (fill) offer(fillCost(state, fill), all * 0.25, { act: 'fill', id: fill });
  offers.sort((a, b) => a[0] - b[0]);
  const first = offers[0];
  return first && state.cash >= first[1] ? [first[2]] : [];
}

/** Whether it is time to sell the name: enough marks for a much better start. */
export const ripe = (state: State) => marksFor(state) >= Math.max(8, state.allMarks * 1.2);
