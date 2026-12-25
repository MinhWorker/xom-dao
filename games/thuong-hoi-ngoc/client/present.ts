/** What the player is putting together and what the screen says, with no page in sight. */
import { cardOf, type Gems, GOLD, guestOf, KINDS } from '../server/game/cards.js';
import { type Deed, MOST_GEMS, PAIR_FROM, type Shop, type View } from '../server/game/model.js';
import { placesOf, sum } from '../server/game/rules.js';

/** The gems picked after a tap on a pile: again on one of a big pile makes it two, then none. */
export function tapPile(bank: Gems, picked: Gems, gem: number): Gems {
  const now = picked[gem] ?? 0;
  const set = (n: number, rest = picked) => rest.map((k, g) => (g === gem ? n : k));
  if (gem === GOLD || !(bank[gem] ?? 0)) return picked;
  if (now === 1 && sum(picked) === 1 && (bank[gem] ?? 0) >= PAIR_FROM) return set(2);
  if (now) return set(0);
  const single = picked.map((n) => Math.min(1, n));
  return sum(single) < 3 ? set(1, single) : picked;
}

/** How many of `gems` must go back. */
export const tooMany = (gems: Gems) => Math.max(0, sum(gems) - MOST_GEMS);

/** What goes back after a tap on one of the player's own `gems`: one more, or none once it is enough. */
export function tapBack(gems: Gems, back: Gems, gem: number): Gems {
  const now = back[gem] ?? 0;
  const more = sum(back) < tooMany(gems) && now < (gems[gem] ?? 0);
  return back.map((n, g) => (g === gem ? (more ? n + 1 : 0) : n));
}

export const total = (a: Gems, b: Gems) => a.map((n, g) => n + (b[g] ?? 0));

/** A deed in a few words, for the panel of who did it. */
export function deedText(deed: Deed): string {
  switch (deed.did) {
    case 'take':
      return `Lấy ${sum(deed.gems)} ngọc`;
    case 'hold':
      return `Giữ ${KINDS[cardOf(deed.card).kind]?.name.toLowerCase()}`;
    case 'buy':
      return `Mua ${KINDS[cardOf(deed.card).kind]?.name.toLowerCase()}`;
    case 'pass':
      return 'Hết nước đi';
  }
}

/** Who came with a purchase: "Công Chúa ghé tiệm". */
export const guestText = (ids: readonly number[]) =>
  `${ids.map((id) => guestOf(id).name).join(', ')} ghé tiệm`;

/** The shops as the Match ended, best first. */
export function standings(shops: readonly Shop[]) {
  const places = placesOf(shops);
  return shops
    .map((shop, seat) => ({ seat, shop, place: places[seat] as number }))
    .sort((a, b) => a.place - b.place || a.seat - b.seat);
}

/** Jewels on sale now that were not in `before`: they come off their deck. */
export function dealt(before: View, now: View): number[] {
  const old = new Set(before.market.flat());
  return now.market.flat().filter((id): id is number => id !== null && !old.has(id));
}
