/**
 * The computer. It tries every move and weighs the shop each leaves it with: the points, what its
 * jewels save in what is still for sale, the guests coming nearer, and how soon it can buy the
 * best jewels. `hard` also counts the turns left and looks at what it leaves the next player.
 */
import type { Rng } from '@xomdao/sdk';
import { type Card, cardOf, GEMS, type Gems, GOLD, type Guest, guestOf } from './cards.js';
import { type BotLevel, MOST_GEMS, MOST_HELD, PAIR_FROM, type Shop, type State } from './model.js';
import { type Move, noGems, ownedOf, play, priceOf, stuck, sum, withGold } from './rules.js';

/** How much of its judgement each level gets wrong. */
const BLUR: Record<BotLevel, number> = { easy: 3, normal: 1, hard: 0 };

/** What the computer cares about, tuned by playing it against itself. */
export const WEIGHTS = {
  /** A point won, and how much more it counts towards the end. */
  point: 1.23,
  latePoint: 0.8,
  /** A jewel owned, less towards the end. */
  jewel: 1.87,
  /** A guest almost won. */
  guest: 1.34,
  /** A jewel's own points, what it saves later at all and for each jewel on sale that needs it. */
  worth: 1.25,
  saves: 1.54,
  wanted: 0.08,
  brings: 0.28,
  /** The best jewels to come, each next one counting less, and less for each turn away. */
  aim: 0.74,
  next: 0.27,
  turn: 0.63,
  /** A gem and a gold in hand, a jewel put aside. */
  gem: 0.11,
  gold: 0.36,
  held: 1.04,
};
export type Weights = typeof WEIGHTS;

/** Every set of gems the bank allows someone to take. */
export function takes(bank: Gems): Gems[] {
  const there = GEMS.filter((g) => (bank[g] ?? 0) > 0);
  const most = Math.min(3, there.length);
  const sets: Gems[] = [];
  const pick = (from: number, gems: Gems, left: number) => {
    if (!left) {
      sets.push(gems);
      return;
    }
    for (let i = from; i < there.length; i++)
      pick(
        i + 1,
        gems.map((n, g) => (g === there[i] ? 1 : n)),
        left - 1,
      );
  };
  if (most) pick(0, noGems(), most);
  for (const g of GEMS)
    if ((bank[g] ?? 0) >= PAIR_FROM) sets.push(noGems().map((_, i) => (i === g ? 2 : 0)));
  return sets;
}

/** How near a shop is to pleasing a guest, 0 to 1. */
function nearness(shop: Shop, guest: Guest, owned: Gems) {
  if (guest.tier) {
    const { tier, count } = guest.tier;
    return Math.min(1, shop.cards.filter((id) => cardOf(id).tier === tier).length / count);
  }
  const need = guest.gems ?? [];
  return sum(need.map((n, g) => Math.min(n, owned[g] ?? 0))) / Math.max(1, sum(need));
}

/** About how many turns of taking gems the shop is from buying `card`. */
function turnsTo(shop: Shop, card: Card, owned: Gems, bank: Gems) {
  let total = 0;
  let most = 0;
  let dry = 0;
  for (const g of GEMS) {
    const lack = Math.max(0, (card.cost[g] ?? 0) - (owned[g] ?? 0) - (shop.gems[g] ?? 0));
    total += lack;
    most = Math.max(most, lack);
    dry += Math.max(0, lack - (bank[g] ?? 0));
  }
  const gold = shop.gems[GOLD] ?? 0;
  const left = Math.max(0, total - gold);
  if (!left) return 0;
  return Math.max(left / 2.6, Math.max(0, most - gold) * 0.85) + dry * 0.8;
}

interface Table {
  bank: Gems;
  /** The jewels on sale. */
  sale: Card[];
  guests: Guest[];
  target: number;
  w: Weights;
}

/** What a jewel is worth to a shop: its points, what it saves later, and the guests it brings. */
function worth(shop: Shop, card: Card, owned: Gems, table: Table) {
  const { w } = table;
  const late = Math.min(1, shop.points / table.target);
  const wanted = sum(
    table.sale.map((c) => ((c.cost[card.gem] ?? 0) > (owned[card.gem] ?? 0) ? 1 : 0)),
  );
  const engine = (w.saves + wanted * w.wanted) * (1 - 0.75 * late);
  const guests = sum(
    table.guests.map((guest) => {
      const helps = guest.tier
        ? guest.tier.tier === card.tier
        : (guest.gems?.[card.gem] ?? 0) > (owned[card.gem] ?? 0);
      return helps ? 0.35 + w.brings * nearness(shop, guest, owned) ** 2 : 0;
    }),
  );
  return card.points * (w.worth + 0.75 * late) + engine + guests;
}

/** How good a shop is, with what is on sale. */
export function strength(shop: Shop, table: Table) {
  const { w } = table;
  const owned = ownedOf(shop);
  const late = Math.min(1, shop.points / table.target);
  let score = shop.points * (w.point + w.latePoint * late) + (shop.points >= table.target ? 60 : 0);
  score += shop.cards.length * w.jewel * (1 - 0.7 * late);
  for (const g of GEMS) score -= Math.max(0, (owned[g] ?? 0) - 4) * 0.7;
  for (const guest of table.guests) score += w.guest * nearness(shop, guest, owned) ** 2;
  const aims = [
    ...table.sale.map((c) => ({ c, held: false })),
    ...shop.held.map((id) => ({ c: cardOf(id), held: true })),
  ]
    .map(({ c, held }) => {
      const turns = turnsTo(shop, c, owned, table.bank);
      return worth(shop, c, owned, table) * (held ? Math.sqrt(w.turn) : w.turn) ** (turns + 0.5);
    })
    .sort((a, b) => b - a);
  for (const [i, aim] of aims.slice(0, 4).entries()) score += aim * w.aim * w.next ** i;
  score += w.gem * sum(shop.gems.slice(0, GOLD)) + w.gold * (shop.gems[GOLD] ?? 0);
  return score - shop.held.length * w.held;
}

const tableOf = (state: State, w: Weights): Table => ({
  w,
  bank: state.bank,
  sale: state.market.flatMap((row) => row.flatMap((id) => (id === null ? [] : [cardOf(id)]))),
  guests: state.guests.map(guestOf),
  target: state.target,
});

/** Which gems someone with too many gives back: each time the one missed least. */
function spare(shop: Shop, gems: Gems, table: Table): Gems {
  const back = noGems();
  let left = gems;
  while (sum(left) > MOST_GEMS) {
    let best = -1;
    let score = Number.NEGATIVE_INFINITY;
    for (const [g, n] of left.entries()) {
      if (!n) continue;
      const s = strength({ ...shop, gems: left.map((k, i) => (i === g ? k - 1 : k)) }, table);
      if (s > score) [best, score] = [g, s];
    }
    back[best] = (back[best] ?? 0) + 1;
    left = left.map((k, i) => (i === best ? k - 1 : k));
  }
  return back;
}

/** Every move worth weighing for the one whose turn it is. */
export function moves(state: State, w = WEIGHTS): Move[] {
  const shop = state.shops[state.turn] as Shop;
  const table = tableOf(state, w);
  const sale = table.sale.map((c) => c.id);
  const out: Move[] = [...sale, ...shop.held]
    .filter((id) => !priceOf(shop, cardOf(id)).short)
    .map((card) => ({ event: 'buy', payload: { card } }));
  for (const gems of takes(state.bank)) {
    const have = shop.gems.map((n, g) => n + (gems[g] ?? 0));
    out.push({ event: 'take', payload: { gems, back: spare(shop, have, table) } });
  }
  if (shop.held.length < MOST_HELD) {
    const back = spare(shop, withGold(state, shop.gems), table);
    for (const card of sale) out.push({ event: 'hold', payload: { card, back } });
  }
  return out;
}

/** The computer's move for the one whose turn it is. */
export function choose(state: State, level: BotLevel, rng: Rng, w = WEIGHTS): Move {
  if (stuck(state)) return { event: 'pass', payload: {} };
  const seat = state.turn;
  const rival = (seat + 1) % state.shops.length;
  /** Decks are not looked into: the stall a jewel leaves counts as empty. */
  const blind = { ...state, decks: state.decks.map(() => []) };
  let best: Move | null = null;
  let top = Number.NEGATIVE_INFINITY;
  for (const move of moves(state, w)) {
    const next = play(blind, move);
    const table = tableOf(next, w);
    let score = strength(next.shops[seat] as Shop, table);
    if (level === 'hard') score -= 0.3 * threat(next.shops[rival] as Shop, table);
    score += (rng() - 0.5) * 2 * BLUR[level];
    if (score > top) [best, top] = [move, score];
  }
  return best ?? { event: 'pass', payload: {} };
}

/** The best purchase the next player could make at once. */
function threat(shop: Shop, table: Table) {
  const owned = ownedOf(shop);
  let most = 0;
  for (const card of table.sale) {
    if (priceOf(shop, card, owned).short) continue;
    const wins = shop.points + card.points >= table.target ? 12 : 0;
    most = Math.max(most, worth(shop, card, owned, table) + wins);
  }
  return most;
}
