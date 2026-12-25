/**
 * The jewels on sale and the guests' wishes. A jewel is a kind of thing (`KINDS`) made of one gem,
 * and every kind exists once in each gem, at the same price turned around the wheel of gems, so no
 * gem is better than another. A card is known by its place in `CARDS`.
 */

/** The five gems, by number; gold (5) stands for any of them. */
export const GEM_NAMES = ['Ngọc bích', 'Hồng ngọc', 'Lam ngọc', 'Tử ngọc', 'Bạch ngọc'] as const;
export const GEMS = [0, 1, 2, 3, 4] as const;
export const GOLD = 5;
export const TIER_NAMES = ['Món xinh', 'Món quý', 'Bảo vật'] as const;

/** How many of each gem, by gem number. */
export type Gems = number[];

export interface Card {
  id: number;
  tier: 0 | 1 | 2;
  /** Its place in `KINDS`. */
  kind: number;
  /** The gem it is made of: once bought it pays one of these in every later purchase. */
  gem: number;
  points: number;
  cost: Gems;
}

interface Kind {
  name: string;
  tier: Card['tier'];
  points: number;
  /** The price in the jewel's own gem, then in the next ones around the wheel. */
  price: [number, number, number, number, number];
}

export const KINDS: readonly Kind[] = [
  { name: 'Nhẫn', tier: 0, points: 0, price: [0, 2, 0, 1, 0] },
  { name: 'Hoa tai', tier: 0, points: 0, price: [1, 0, 1, 1, 1] },
  { name: 'Khuy áo', tier: 0, points: 0, price: [0, 0, 1, 0, 2] },
  { name: 'Vòng tay', tier: 0, points: 0, price: [0, 1, 0, 2, 1] },
  { name: 'Trâm cài', tier: 0, points: 0, price: [1, 0, 0, 2, 1] },
  { name: 'Mặt dây', tier: 0, points: 1, price: [0, 3, 2, 0, 0] },
  { name: 'Kẹp tóc', tier: 0, points: 1, price: [0, 0, 0, 1, 4] },
  { name: 'Dây chuyền', tier: 1, points: 1, price: [0, 3, 2, 0, 2] },
  { name: 'Lược', tier: 1, points: 2, price: [0, 0, 4, 0, 4] },
  { name: 'Quạt', tier: 1, points: 2, price: [3, 1, 0, 4, 0] },
  { name: 'Gương', tier: 1, points: 2, price: [0, 5, 0, 3, 0] },
  { name: 'Tráp', tier: 1, points: 3, price: [0, 0, 2, 6, 0] },
  { name: 'Đèn sen', tier: 2, points: 4, price: [3, 0, 3, 5, 3] },
  { name: 'Bảo ấn', tier: 2, points: 4, price: [0, 3, 6, 0, 3] },
  { name: 'Vương miện', tier: 2, points: 5, price: [3, 0, 0, 3, 7] },
];

export const CARDS: readonly Card[] = KINDS.flatMap((k, kind) =>
  GEMS.map((gem) => ({
    id: kind * 5 + gem,
    tier: k.tier,
    kind,
    gem,
    points: k.points,
    cost: GEMS.map((g) => k.price[(g - gem + 5) % 5] as number),
  })),
);

export const cardOf = (id: number) => CARDS[id] as Card;
/** "Nhẫn hồng ngọc". */
export const cardName = ({ kind, gem }: Card) =>
  `${KINDS[kind]?.name} ${GEM_NAMES[gem]?.toLowerCase()}`;

/**
 * A guest visits whoever first owns what they came to see, and brings points: so many jewels of
 * each gem, or so many of a tier.
 */
export interface Guest {
  id: number;
  name: string;
  points: number;
  gems?: Gems;
  tier?: { tier: Card['tier']; count: number };
}

export const GUESTS: readonly Guest[] = [
  { name: 'Bà Phú Hộ', points: 3, gems: [4, 0, 3, 0, 0] },
  { name: 'Cô Dâu', points: 3, gems: [0, 4, 0, 0, 3] },
  { name: 'Thuyền Trưởng', points: 3, gems: [0, 0, 4, 3, 0] },
  { name: 'Nàng Ca Kỹ', points: 3, gems: [0, 3, 0, 4, 0] },
  { name: 'Cụ Đồ', points: 3, gems: [3, 0, 0, 0, 4] },
  { name: 'Quan Tuần Phủ', points: 4, gems: [3, 3, 0, 3, 0] },
  { name: 'Lái Buôn', points: 4, gems: [0, 3, 3, 0, 3] },
  { name: 'Tiểu Thư', points: 4, gems: [3, 0, 0, 3, 3] },
  { name: 'Công Chúa', points: 4, gems: [2, 2, 2, 2, 2] },
  { name: 'Sứ Thần', points: 3, tier: { tier: 1, count: 4 } },
  { name: 'Hoàng Thân', points: 3, tier: { tier: 2, count: 2 } },
].map((guest, id) => ({ ...guest, id }) as Guest);

export const guestOf = (id: number) => GUESTS[id] as Guest;
