/** The regulars: who comes, what they ask and what they give for it. */
import { random } from '@xomdao/solo';
import {
  COMBOS,
  FILL_IDS,
  HEARTS,
  REGULAR_IDS,
  REGULARS,
  type RegularId,
  type Wish,
} from './content.js';
import type { Emit, State } from './model.js';
import { CHAY_MASK, COMBO_MASKS, combosIn, has, size, TAG_MASKS } from './sandwich.js';
import { count, earn, gift, slots, up, worth } from './shops.js';
import { GUEST } from './tuning.js';

/** Whether a sandwich is what a wish asks. */
export function grants(state: State, wish: Wish, mask: number): boolean {
  switch (wish.k) {
    case 'tag':
      return size(mask & TAG_MASKS[wish.tag]) >= wish.n;
    case 'no':
      return (mask & TAG_MASKS[wish.tag]) === 0;
    case 'has':
      return has(mask, wish.fill);
    case 'not':
      return !has(mask, wish.fill);
    case 'count':
      return size(mask) === wish.n;
    case 'full':
      return size(mask) >= slots(state);
    case 'chay':
      return (mask & ~CHAY_MASK) === 0;
    case 'combo': {
      const need = COMBO_MASKS[wish.combo] ?? 0;
      return (mask & need) === need;
    }
    case 'new':
      return !state.tried.includes(mask);
  }
}

const all = (state: State, wishes: readonly Wish[], mask: number) =>
  wishes.every((wish) => grants(state, wish, mask));

/** Some sandwich from the player's own fillings that grants the wishes; 0 if none was found. */
function answer(state: State, wishes: readonly Wish[], tries: number) {
  const mine = FILL_IDS.flatMap((_, i) => (state.fills & (1 << i) ? [1 << i] : []));
  const most = Math.min(slots(state), mine.length);
  for (let t = 0; t < tries; t++) {
    let mask = 0;
    // Starting from what they ask by name makes the rest easy to meet by chance.
    for (const wish of wishes) {
      if (wish.k === 'has') mask |= 1 << FILL_IDS.indexOf(wish.fill);
      if (wish.k === 'combo') mask |= COMBO_MASKS[wish.combo] ?? 0;
    }
    const n = wishes.some((w) => w.k === 'full') ? most : 1 + Math.floor(random(state) * most);
    for (let i = 0; size(mask) < n && i < 12; i++)
      mask |= mine[Math.floor(random(state) * mine.length)] ?? 0;
    if (mask & ~state.fills) return 0;
    if (mask && size(mask) <= most && all(state, wishes, mask)) return mask;
  }
  return 0;
}

const clash = (a: Wish, b: Wish) =>
  (a.k === b.k && a.k !== 'no' && a.k !== 'has' && a.k !== 'not' && !('tag' in a)) ||
  ('tag' in a && 'tag' in b && a.tag === b.tag) ||
  (a.k === 'count' && b.k === 'full') ||
  (a.k === 'full' && b.k === 'count');

/** What someone asks today: their own ways first, then things true of a sandwich that can be made. */
export function wishesOf(state: State, who: RegularId): Wish[] {
  const { always, likes } = REGULARS[who];
  const hearts = state.hearts[who] ?? 0;
  let wishes: Wish[] = [...always];
  let mask = answer(state, wishes, 200);
  if (!mask) {
    wishes = [];
    mask = answer(state, wishes, 20);
  }
  const more = hearts >= 2 ? 2 : 1;
  for (let i = 0; i < 8 && wishes.length < always.length + more; i++) {
    let wish = likes[Math.floor(random(state) * likes.length)] as Wish;
    if (wish.k === 'combo') {
      const known = state.book.filter(
        (c) =>
          ((COMBO_MASKS[c] ?? 0) & ~state.fills) === 0 && size(COMBO_MASKS[c] ?? 0) <= slots(state),
      );
      const combo = known[Math.floor(random(state) * known.length)];
      if (combo === undefined) continue;
      wish = { k: 'combo', combo };
    }
    if (wish.k === 'count' && wish.n > slots(state)) continue;
    if (wishes.some((w) => clash(w, wish))) continue;
    const found = answer(state, [...wishes, wish], 80);
    if (!found) continue;
    wishes.push(wish);
    mask = found;
  }
  // The better they know the shop, the more exactly they ask.
  const exact = hearts >= 7 ? 2 : hearts >= 4 ? 1 : 0;
  for (let i = 0; i < exact; i++) {
    const inside = FILL_IDS.filter((id) => has(mask, id));
    const outside = FILL_IDS.filter((id) => has(state.fills, id) && !has(mask, id));
    const by = i === 0 || !outside.length;
    const from = by ? inside : outside;
    const fill = from[Math.floor(random(state) * from.length)];
    if (!fill) continue;
    const wish: Wish = by ? { k: 'has', fill } : { k: 'not', fill };
    if (!wishes.some((w) => 'fill' in w && w.fill === fill)) wishes.push(wish);
  }
  return wishes;
}

function next(state: State): RegularId {
  const places = state.counts.tiem ?? 1;
  const come = REGULAR_IDS.filter((id) => REGULARS[id].from <= places && id !== state.last);
  const fresh = come.filter((id) => state.hearts[id] === undefined);
  const wanting = come.filter((id) => (state.hearts[id] ?? 0) < HEARTS);
  const from = fresh.length ? fresh.slice(0, 1) : wanting.length ? wanting : come;
  return from[Math.floor(random(state) * from.length)] ?? 'ba-tu';
}

const gap = (state: State) => GUEST.gap / (1 + gift(state, 'quen') + 0.2 * up(state, 'ghe'));

export function guestStep(state: State, dt: number, emit: Emit) {
  const { guest } = state;
  if (guest) {
    guest.left -= dt;
    if (guest.left > 0) return;
    state.guest = null;
    state.nextGuest = gap(state);
    emit({ kind: 'gone', who: guest.who });
    return;
  }
  state.nextGuest -= dt;
  if (state.nextGuest > 0) return;
  const who = next(state);
  const wait = REGULARS[who].waits;
  state.serial++;
  state.last = who;
  state.guest = {
    id: state.serial,
    who,
    wishes: wishesOf(state, who),
    line: Math.floor(random(state) * REGULARS[who].asks.length),
    left: wait,
    wait,
  };
  emit({ kind: 'guest', who });
}

/** A regular tells of one filling of a recipe not found yet: one already spoken of, or one that can be made. */
function tell(state: State, emit: Emit) {
  const open = COMBOS.flatMap((_, i) => {
    const need = COMBO_MASKS[i] as number;
    const told = state.hints[i] ?? 0;
    // The last filling is for the player to find.
    if (state.book.includes(i) || size(need) > slots(state) + 1 || size(need & ~told) < 2)
      return [];
    return [{ i, lacks: size(need & ~state.fills), told: size(told) }];
  }).sort((a, b) => a.lacks - b.lacks || b.told - a.told || a.i - b.i);
  const it = open[0];
  if (!it) return;
  const need = (COMBO_MASKS[it.i] as number) & ~(state.hints[it.i] ?? 0);
  const left = FILL_IDS.flatMap((_, f) => (need & (1 << f) ? [f] : []));
  const fill = left[Math.floor(random(state) * left.length)] as number;
  state.hints[it.i] = (state.hints[it.i] ?? 0) | (1 << fill);
  emit({ kind: 'hint', combo: it.i, fill });
}

/** Hands the regular a sandwich. */
export function serve(state: State, menu: number, emit: Emit) {
  const { guest } = state;
  if (!guest) return;
  const met = guest.wishes.filter((wish) => grants(state, wish, menu)).length;
  const right = met === guest.wishes.length;
  const recipes = combosIn(menu).length;
  const pays = worth(state, GUEST.pays, GUEST.sells) * (1 + GUEST.recipe * recipes);
  const cash = right ? pays : pays * GUEST.wrong;
  const { who } = guest;
  state.guest = null;
  state.nextGuest = gap(state);
  earn(state, cash);
  const before = state.hearts[who] ?? 0;
  const heart = right ? Math.min(HEARTS, before + 1) : before;
  state.hearts[who] = heart;
  if (heart > before) count(state, 'tim');
  emit({ kind: 'served', who, cash, good: right, heart: heart > before ? heart : 0 });
  if (heart > before || (right && random(state) < 0.35)) tell(state, emit);
}
