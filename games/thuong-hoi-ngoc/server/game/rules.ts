/** What a player may do and what it changes, shared by the referee, the computer and the client. */
import { type Card, cardOf, GEMS, type Gems, GOLD, type Guest, guestOf } from './cards.js';
import {
  type Deed,
  MOST_GEMS,
  MOST_HELD,
  PAIR_FROM,
  type Shop,
  type State,
  type View,
} from './model.js';

export type Move =
  | { event: 'take'; payload: { gems: Gems; back: Gems } }
  | { event: 'hold'; payload: { card: number; back: Gems } }
  | { event: 'buy'; payload: { card: number } }
  | { event: 'pass'; payload: Record<string, never> };

/** What the rules read of a table, which the state and a view both have. */
export type Table = Pick<View, 'bank' | 'market' | 'guests' | 'shops' | 'turn'>;

export const sum = (gems: readonly number[]) => gems.reduce((a, b) => a + b, 0);
export const noGems = (): Gems => [0, 0, 0, 0, 0, 0];
const plus = (a: Gems, b: Gems, sign = 1) => a.map((n, i) => n + sign * (b[i] ?? 0));

/** How many jewels of each gem a shop owns. */
export function ownedOf(shop: Pick<Shop, 'cards'>): Gems {
  const owned = [0, 0, 0, 0, 0];
  for (const id of shop.cards) {
    const { gem } = cardOf(id);
    owned[gem] = (owned[gem] ?? 0) + 1;
  }
  return owned;
}

/** What `card` costs the shop: its gems, and gold for what is missing; `short`: still missing. */
export function priceOf(shop: Shop, card: Card, owned = ownedOf(shop)) {
  const pay = noGems();
  let missing = 0;
  for (const g of GEMS) {
    const due = Math.max(0, (card.cost[g] ?? 0) - (owned[g] ?? 0));
    pay[g] = Math.min(due, shop.gems[g] ?? 0);
    missing += due - pay[g];
  }
  pay[GOLD] = Math.min(missing, shop.gems[GOLD] ?? 0);
  return { pay, short: missing - pay[GOLD] };
}

/** What each gem of `card` still lacks, before gold. */
export const lacks = (shop: Shop, card: Card, owned = ownedOf(shop)): Gems =>
  GEMS.map((g) => Math.max(0, (card.cost[g] ?? 0) - (owned[g] ?? 0) - (shop.gems[g] ?? 0)));

export function pleased(shop: Pick<Shop, 'cards'>, guest: Guest, owned = ownedOf(shop)) {
  const { gems, tier } = guest;
  if (gems) return gems.every((n, g) => (owned[g] ?? 0) >= n);
  return !!tier && shop.cards.filter((id) => cardOf(id).tier === tier.tier).length >= tier.count;
}

/** Why these gems can't be taken, or `null`. */
export function takeProblem(bank: Gems, gems: Gems): string | null {
  const n = sum(gems);
  if (n === 0) return 'Chọn ngọc đã';
  if (gems[GOLD]) return 'Giữ chỗ mới được vàng';
  if (gems.some((k, g) => k > (bank[g] ?? 0))) return 'Kho không còn đủ ngọc đó';
  const pair = gems.findIndex((k) => k > 1);
  if (pair < 0) return n <= 3 ? null : 'Chỉ lấy tối đa 3 viên';
  if (n !== 2) return 'Lấy 2 viên cùng màu thì không lấy thêm màu khác';
  return (bank[pair] ?? 0) >= PAIR_FROM ? null : `Phải còn ${PAIR_FROM} viên mới lấy được 2`;
}

/** Why `back` can't be given back by someone who then has `gems`, or `null`. */
export function backProblem(gems: Gems, back: Gems): string | null {
  const over = Math.max(0, sum(gems) - MOST_GEMS);
  if (sum(back) !== over)
    return over ? `Trả lại ${over} viên, chỉ giữ được ${MOST_GEMS}` : 'Không cần trả ngọc';
  return back.some((n, g) => n > (gems[g] ?? 0)) ? 'Không có ngọc đó để trả' : null;
}

const onSale = (table: Table, card: number) => table.market.some((row) => row.includes(card));

/** Whether the shop has any gems to take, jewel to put aside or jewel to buy. */
export function stuck(table: Table): boolean {
  const shop = table.shops[table.turn] as Shop;
  if (sum(table.bank.slice(0, GOLD))) return false;
  const sale = table.market.flat().filter((id) => id !== null);
  if (sale.length && shop.held.length < MOST_HELD) return false;
  return [...sale, ...shop.held].every((id) => priceOf(shop, cardOf(id)).short > 0);
}

/** The shop with gold for a jewel put aside, if there is any. */
export const withGold = (table: Table, gems: Gems) =>
  gems.map((n, g) => (g === GOLD && (table.bank[GOLD] ?? 0) > 0 ? n + 1 : n));

/** Why the one whose turn it is can't make this move (Vietnamese), or `null`. */
export function problem(table: Table, move: Move): string | null {
  const shop = table.shops[table.turn] as Shop;
  switch (move.event) {
    case 'take': {
      const { gems, back } = move.payload;
      return takeProblem(table.bank, gems) ?? backProblem(plus(shop.gems, gems), back);
    }
    case 'hold':
      if (!onSale(table, move.payload.card)) return 'Món này không còn trên quầy';
      if (shop.held.length >= MOST_HELD) return `Chỉ giữ chỗ được ${MOST_HELD} món`;
      return backProblem(withGold(table, shop.gems), move.payload.back);
    case 'buy': {
      const { card } = move.payload;
      if (!onSale(table, card) && !shop.held.includes(card)) return 'Món này không còn trên quầy';
      return priceOf(shop, cardOf(card)).short ? 'Chưa đủ ngọc để mua' : null;
    }
    case 'pass':
      return stuck(table) ? null : 'Bạn vẫn còn nước đi';
  }
}

/** The state after a move that has no `problem`; the turn is not passed on yet. */
export function play(state: State, move: Move): State {
  const seat = state.turn;
  const market = state.market.map((row) => [...row]);
  const decks = state.decks.map((deck) => [...deck]);
  let shop = state.shops[seat] as Shop;
  let { bank, guests } = state;
  let deed: Deed;
  /** Takes a jewel off its stall and puts the next of its deck there. */
  const sold = (card: number) => {
    const { tier } = cardOf(card);
    const row = market[tier] as (number | null)[];
    row[row.indexOf(card)] = decks[tier]?.shift() ?? null;
  };
  switch (move.event) {
    case 'take': {
      const { gems, back } = move.payload;
      shop = { ...shop, gems: plus(plus(shop.gems, gems), back, -1) };
      bank = plus(plus(bank, gems, -1), back);
      deed = { seat, did: 'take', gems, back };
      break;
    }
    case 'hold': {
      const { card, back } = move.payload;
      const gems = withGold(state, shop.gems);
      const gold = gems[GOLD] !== shop.gems[GOLD];
      sold(card);
      shop = { ...shop, gems: plus(gems, back, -1), held: [...shop.held, card] };
      bank = plus(bank, back);
      if (gold) bank = bank.map((n, g) => (g === GOLD ? n - 1 : n));
      deed = { seat, did: 'hold', card, gold, back };
      break;
    }
    case 'buy': {
      const { card } = move.payload;
      const held = shop.held.includes(card);
      const { pay } = priceOf(shop, cardOf(card));
      if (!held) sold(card);
      const cards = [...shop.cards, card];
      const come = guests.filter((id) => pleased({ cards }, guestOf(id)));
      guests = guests.filter((id) => !come.includes(id));
      shop = {
        gems: plus(shop.gems, pay, -1),
        cards,
        held: shop.held.filter((id) => id !== card),
        guests: [...shop.guests, ...come],
        points: shop.points + cardOf(card).points + sum(come.map((id) => guestOf(id).points)),
      };
      bank = plus(bank, pay);
      deed = { seat, did: 'buy', card, paid: pay, held, guests: come };
      break;
    }
    case 'pass':
      deed = { seat, did: 'pass' };
  }
  const shops = state.shops.map((s, i) => (i === seat ? shop : s));
  return { ...state, bank, market, decks, guests, shops, deed };
}

/** Everyone's place: the most points, then the fewest jewels bought. */
export const placesOf = (shops: readonly Shop[]) =>
  shops.map(
    (a) =>
      1 +
      shops.filter(
        (b) => b.points > a.points || (b.points === a.points && b.cards.length < a.cards.length),
      ).length,
  );
