/**
 * Everything the smithy knows: metals, alloys, grips, charms, baths, tools, heroes, beasts and levels.
 * Saves know wares, tools and alloys by id and levels by their place in `ROWS`: add levels at the end only.
 */
import type { Bath, Element, Kind } from './model.js';

export interface Metal {
  id: string;
  name: string;
  /** What one ingot brings; a pot gives the average of what is in it. */
  sharp: number;
  tough: number;
  weight: number;
  /** The heat it melts at, 0 to 1. */
  melt: number;
  price: number;
  /** The level it comes to the shop with. */
  from: number;
  element?: Element;
  power?: number;
}

/** Never runs out, so that something can always be forged. */
export const FREE = new Set(['sat', 'tre']);

export const METALS: readonly Metal[] = [
  { id: 'sat', name: 'Sắt', sharp: 5, tough: 5, weight: 6, melt: 0.6, price: 0, from: 0 },
  { id: 'than', name: 'Than hoa', sharp: 4, tough: 2, weight: 1, melt: 0.7, price: 4, from: 0 },
  { id: 'dong', name: 'Đồng', sharp: 3, tough: 8, weight: 7, melt: 0.45, price: 6, from: 1 },
  { id: 'thiec', name: 'Thiếc', sharp: 5, tough: 3, weight: 2, melt: 0.35, price: 7, from: 3 },
  { id: 'chi', name: 'Chì', sharp: 2, tough: 7, weight: 14, melt: 0.35, price: 9, from: 5 },
  {
    id: 'bac',
    name: 'Bạc',
    sharp: 8,
    tough: 6,
    weight: 5,
    melt: 0.5,
    price: 15,
    from: 8,
    element: 'thieng',
    power: 3,
  },
  {
    id: 'cat-den',
    name: 'Cát đen',
    sharp: 11,
    tough: 7,
    weight: 6,
    melt: 0.68,
    price: 20,
    from: 10,
  },
  { id: 'vang', name: 'Vàng', sharp: 7, tough: 9, weight: 13, melt: 0.5, price: 30, from: 13 },
  {
    id: 'huyen-thiet',
    name: 'Huyền thiết',
    sharp: 13,
    tough: 15,
    weight: 15,
    melt: 0.75,
    price: 38,
    from: 16,
  },
  {
    id: 'han-thiet',
    name: 'Hàn thiết',
    sharp: 15,
    tough: 10,
    weight: 5,
    melt: 0.42,
    price: 45,
    from: 19,
    element: 'bang',
    power: 6,
  },
  {
    id: 'van-thach',
    name: 'Vẫn thạch',
    sharp: 19,
    tough: 13,
    weight: 10,
    melt: 0.78,
    price: 58,
    from: 22,
  },
  {
    id: 'xich-dong',
    name: 'Xích đồng',
    sharp: 16,
    tough: 20,
    weight: 9,
    melt: 0.8,
    price: 66,
    from: 25,
    element: 'lua',
    power: 8,
  },
];

export interface Alloy {
  id: string;
  name: string;
  of: readonly string[];
  sharp: number;
  tough: number;
  weight: number;
  element?: Element;
  power?: number;
  /** What the notebook says before it is found. */
  clue: string;
}

/** Metals that make something more together. A pot counts its two best. */
export const ALLOYS: readonly Alloy[] = [
  {
    id: 'thep',
    name: 'Thép',
    of: ['sat', 'sat', 'than'],
    sharp: 5,
    tough: 3,
    weight: 0,
    clue: 'Hai phần thứ rẻ nhất lò, thêm một phần lấy từ bếp.',
  },
  {
    id: 'dong-thanh',
    name: 'Đồng thanh',
    of: ['dong', 'thiec'],
    sharp: 4,
    tough: 4,
    weight: 0,
    clue: 'Hai thứ dễ chảy, một đỏ một trắng. Trống Đông Sơn đúc bằng nó.',
  },
  {
    id: 'gang',
    name: 'Gang',
    of: ['sat', 'than', 'than'],
    sharp: 1,
    tough: 4,
    weight: 4,
    clue: 'Như Thép mà quá tay than.',
  },
  {
    id: 'thau-chi',
    name: 'Đồng chì',
    of: ['dong', 'chi'],
    sharp: 2,
    tough: 4,
    weight: 4,
    clue: 'Đỏ trộn với thứ nặng nhất.',
  },
  {
    id: 'bac-rong',
    name: 'Bạc ròng',
    of: ['bac', 'thiec'],
    sharp: 5,
    tough: 1,
    weight: -2,
    element: 'thieng',
    power: 2,
    clue: 'Hai thứ cùng màu trắng. Nhẹ tênh, ma sợ.',
  },
  {
    id: 'thep-hoa',
    name: 'Thép hoa',
    of: ['cat-den', 'sat', 'than'],
    sharp: 8,
    tough: 5,
    weight: 0,
    clue: 'Thép mà thay một phần bằng cát suối. Lưỡi nổi vân như mây.',
  },
  {
    id: 'dong-den',
    name: 'Đồng đen',
    of: ['dong', 'vang'],
    sharp: 6,
    tough: 7,
    weight: 4,
    element: 'set',
    power: 5,
    clue: 'Đỏ gặp vàng lại hoá đen. Đồn rằng hút được sét.',
  },
  {
    id: 'thep-trang',
    name: 'Thép trắng',
    of: ['cat-den', 'bac'],
    sharp: 7,
    tough: 3,
    weight: -2,
    element: 'thieng',
    power: 2,
    clue: 'Cát suối nấu với thứ làm ma sợ.',
  },
  {
    id: 'huyen-cuong',
    name: 'Huyền cương',
    of: ['huyen-thiet', 'than'],
    sharp: 10,
    tough: 9,
    weight: 3,
    clue: 'Thứ sắt đen nhất, thêm thứ đen nhất trong bếp.',
  },
  {
    id: 'tuyet-cuong',
    name: 'Tuyết cương',
    of: ['han-thiet', 'thiec'],
    sharp: 10,
    tough: 5,
    weight: -1,
    element: 'bang',
    power: 7,
    clue: 'Sắt lạnh pha với thứ trắng, dễ chảy.',
  },
  {
    id: 'thien-cuong',
    name: 'Thiên cương',
    of: ['van-thach', 'cat-den'],
    sharp: 16,
    tough: 6,
    weight: 0,
    clue: 'Đá trên trời gặp cát dưới suối.',
  },
  {
    id: 'long-huyet',
    name: 'Long huyết',
    of: ['xich-dong', 'huyen-thiet'],
    sharp: 15,
    tough: 15,
    weight: 2,
    element: 'lua',
    power: 9,
    clue: 'Đồng nóng đỏ với sắt đen kịt. Tay cầm còn thấy ấm.',
  },
  {
    id: 'ngu-kim',
    name: 'Ngũ kim',
    of: ['vang', 'bac', 'dong', 'sat', 'thiec'],
    sharp: 24,
    tough: 22,
    weight: -3,
    element: 'thieng',
    power: 12,
    clue: 'Đủ năm thứ kim: vàng, trắng, đỏ, đen, xám.',
  },
];

export interface Grip {
  id: string;
  name: string;
  sharp: number;
  tough: number;
  weight: number;
  power?: number;
  price: number;
  from: number;
}

export const GRIPS: readonly Grip[] = [
  { id: 'tre', name: 'Cán tre', sharp: 0, tough: 0, weight: 0, price: 0, from: 0 },
  { id: 'lim', name: 'Gỗ lim', sharp: 0, tough: 3, weight: 2, price: 6, from: 2 },
  { id: 'may', name: 'Song mây', sharp: 0, tough: 1, weight: -2, price: 10, from: 6 },
  { id: 'sung', name: 'Sừng trâu', sharp: 3, tough: 3, weight: 1, price: 18, from: 12 },
  {
    id: 'vay-rong',
    name: 'Vảy rồng',
    sharp: 5,
    tough: 6,
    weight: 0,
    power: 4,
    price: 45,
    from: 21,
  },
];

export interface Charm {
  id: string;
  name: string;
  element: Element;
  power: number;
  price: number;
  from: number;
}

export const CHARMS: readonly Charm[] = [
  { id: 'da-lua', name: 'Đá lửa', element: 'lua', power: 5, price: 8, from: 3 },
  { id: 'noc-ran', name: 'Nọc rắn', element: 'doc', power: 6, price: 12, from: 6 },
  { id: 'bua-vang', name: 'Bùa vàng', element: 'thieng', power: 7, price: 14, from: 9 },
  { id: 'da-set', name: 'Lưỡi tầm sét', element: 'set', power: 10, price: 24, from: 13 },
  { id: 'ngoc-bang', name: 'Ngọc băng', element: 'bang', power: 13, price: 32, from: 18 },
  { id: 'ngoc-lua', name: 'Ngọc lửa', element: 'lua', power: 18, price: 48, from: 23 },
];

/** What the metal is quenched in: shares added to the sharpness, the toughness and the element. */
export const BATH: Record<
  Bath,
  { name: string; sharp: number; tough: number; power: number; from: number }
> = {
  nuoc: { name: 'Nước giếng', sharp: 0.15, tough: -0.1, power: 0, from: 0 },
  dau: { name: 'Dầu lạc', sharp: -0.05, tough: 0.25, power: 0, from: 1 },
  ruou: { name: 'Rượu nếp', sharp: 0, tough: 0, power: 0.4, from: 6 },
};

/** What each kind of weapon makes of its metal. `first`: it strikes before the beast can. */
export const KIND: Record<
  Kind,
  { name: string; sharp: number; tough: number; weight: number; first: boolean }
> = {
  dao: { name: 'Dao', sharp: 1, tough: 0.9, weight: 0.6, first: false },
  kiem: { name: 'Kiếm', sharp: 1.1, tough: 1, weight: 0.85, first: false },
  giao: { name: 'Giáo', sharp: 1.05, tough: 0.95, weight: 0.8, first: true },
  riu: { name: 'Rìu', sharp: 1.15, tough: 1.1, weight: 1.25, first: false },
  bua: { name: 'Búa', sharp: 0.95, tough: 1.35, weight: 1.6, first: false },
  'dai-dao': { name: 'Đại đao', sharp: 1.3, tough: 1, weight: 1.2, first: false },
};

export interface Tool {
  id: string;
  name: string;
  /** What each level does, in a few words. */
  does: string;
  /** Scales for each level. */
  costs: readonly number[];
}

export const TOOLS: readonly Tool[] = [
  { id: 'be', name: 'Bễ thổi', does: 'Giữ lửa nấu dễ hơn', costs: [4, 9, 18, 32] },
  {
    id: 'bua',
    name: 'Búa tạ',
    does: 'Mỗi nhát dàn được nhiều kim loại hơn',
    costs: [4, 9, 18, 32],
  },
  { id: 'de', name: 'Đe', does: 'Phôi nguội chậm hơn', costs: [5, 11, 22, 38] },
  {
    id: 'be-toi',
    name: 'Bể tôi',
    does: 'Canh lúc nhúng, lúc nhấc rộng tay hơn',
    costs: [5, 11, 22, 38],
  },
  { id: 'da-mai', name: 'Đá mài', does: 'Mài nhanh hơn, lưỡi ít cháy', costs: [4, 9, 18, 32] },
  { id: 'noi', name: 'Nồi nấu', does: 'Thêm một chỗ cho kim loại', costs: [16, 60] },
  { id: 'phu', name: 'Thợ phụ', does: 'Làm thay một công đoạn', costs: [8, 18, 34, 60] },
  { id: 'hieu', name: 'Biển hiệu', does: 'Khách trả thêm tiền', costs: [6, 14, 26, 44] },
];

/** The mark the apprentice earns, by level. */
export const HELPER = [0, 0.6, 0.72, 0.83, 0.92];
/** What every level of the sign adds to what customers pay. */
export const SIGN = 0.2;

export interface Hero {
  id: string;
  name: string;
  kind: Kind;
  health: number;
}

export const HEROES = {
  ti: { id: 'ti', name: 'Tí chăn trâu', kind: 'dao', health: 0.9 },
  man: { id: 'man', name: 'Cô Mận', kind: 'kiem', health: 1 },
  sau: { id: 'sau', name: 'Bác Sáu thợ săn', kind: 'giao', health: 1 },
  lam: { id: 'lam', name: 'Ông Lâm tiều phu', kind: 'riu', health: 1.05 },
  trang: { id: 'trang', name: 'Đô vật Tráng', kind: 'bua', health: 1.2 },
  tham: { id: 'tham', name: 'Nữ tướng Thắm', kind: 'dai-dao', health: 1.1 },
} as const satisfies Record<string, Hero>;
export type HeroId = keyof typeof HEROES;

export interface Beast {
  name: string;
  /** Takes off every blow what weight does not make up for. */
  hide: number;
  /** 0 to 3: how often it slips away from a heavy weapon, and how often it bites. */
  quick: number;
  weak: Element | null;
  resists: Element | null;
  /** Only silver and elements bite on it. */
  ghost?: boolean;
  /** Eats metal: a weapon wears much faster. */
  acid?: boolean;
}

export const BEASTS = {
  nhim: { name: 'Nhím xù', hide: 3, quick: 0, weak: 'lua', resists: null },
  'heo-rung': { name: 'Heo rừng', hide: 5, quick: 1, weak: null, resists: null },
  ong: { name: 'Ong bắp cày', hide: 0, quick: 3, weak: 'lua', resists: 'doc' },
  'gau-ngua': { name: 'Gấu ngựa', hide: 7, quick: 0, weak: null, resists: null },
  'ong-ba-muoi': { name: 'Ông Ba Mươi', hide: 5, quick: 2, weak: 'lua', resists: null },
  'coc-tia': { name: 'Cóc tía', hide: 4, quick: 0, weak: 'lua', resists: 'doc', acid: true },
  'cua-da': { name: 'Cua đá', hide: 13, quick: 0, weak: 'set', resists: 'lua' },
  'ma-troi': { name: 'Ma trơi', hide: 0, quick: 2, weak: 'thieng', resists: 'lua', ghost: true },
  'ca-sau': { name: 'Cá sấu', hide: 11, quick: 1, weak: 'doc', resists: 'bang' },
  'thuong-luong': { name: 'Thuồng luồng', hide: 9, quick: 1, weak: 'set', resists: 'doc' },
  doi: { name: 'Dơi khổng lồ', hide: 0, quick: 3, weak: 'set', resists: null },
  'nhen-hang': { name: 'Nhện hang', hide: 6, quick: 1, weak: 'lua', resists: 'doc', acid: true },
  'nguoi-da': { name: 'Người đá', hide: 20, quick: 0, weak: 'set', resists: 'doc' },
  'bo-cap': { name: 'Bọ cạp', hide: 15, quick: 2, weak: 'bang', resists: 'doc' },
  'ret-chua': { name: 'Rết chúa', hide: 14, quick: 2, weak: 'lua', resists: 'doc', acid: true },
  'soi-tuyet': { name: 'Sói tuyết', hide: 6, quick: 3, weak: 'lua', resists: 'bang' },
  'ma-ao-trang': {
    name: 'Ma áo trắng',
    hide: 0,
    quick: 1,
    weak: 'thieng',
    resists: 'bang',
    ghost: true,
  },
  'nguoi-tuyet': { name: 'Người tuyết', hide: 16, quick: 0, weak: 'lua', resists: 'bang' },
  'chim-bang': { name: 'Chim băng', hide: 5, quick: 3, weak: 'set', resists: 'bang' },
  'voi-chin-nga': { name: 'Voi Chín Ngà', hide: 24, quick: 0, weak: 'lua', resists: 'bang' },
  'tieu-quy': { name: 'Tiểu quỷ', hide: 6, quick: 3, weak: 'thieng', resists: 'lua' },
  'trau-lua': { name: 'Trâu lửa', hide: 22, quick: 1, weak: 'bang', resists: 'lua' },
  'tuong-xuong': {
    name: 'Tướng xương',
    hide: 10,
    quick: 1,
    weak: 'thieng',
    resists: 'doc',
    ghost: true,
  },
  'ga-lua': { name: 'Gà lửa chín cựa', hide: 12, quick: 3, weak: 'bang', resists: 'lua' },
  'chan-tinh': { name: 'Chằn Tinh', hide: 26, quick: 1, weak: 'bang', resists: 'lua', acid: true },
} as const satisfies Record<string, Beast>;
export type BeastId = keyof typeof BEASTS;

/** What a customer asks for besides winning. */
export type Wish =
  | { is: 'light'; n: number }
  | { is: 'heavy'; n: number }
  | { is: 'sharp'; n: number }
  | { is: 'tough'; n: number }
  | { is: 'element'; element: Element }
  | { is: 'metal'; id: string }
  | { is: 'alloy'; id: string };

export const LANDS = ['Bìa rừng', 'Đầm lầy', 'Hang đá', 'Đỉnh sương', 'Cửa Quỷ'] as const;
export const PER_LAND = 6;

export interface Row {
  beast: BeastId;
  hero: HeroId;
  wish: Wish;
  /** Tuned by `sim/simulate.ts --tune`. */
  health: number;
  hit: number;
  loot: readonly [id: string, count: number][];
}

export const ROWS: readonly Row[] = [
  {
    beast: 'nhim',
    hero: 'ti',
    wish: { is: 'light', n: 5 },
    health: 21,
    hit: 9.5,
    loot: [['than', 2]],
  },
  {
    beast: 'heo-rung',
    hero: 'man',
    wish: { is: 'metal', id: 'dong' },
    health: 23,
    hit: 9,
    loot: [['dong', 2]],
  },
  {
    beast: 'nhim',
    hero: 'sau',
    wish: { is: 'tough', n: 7 },
    health: 28,
    hit: 13.2,
    loot: [
      ['than', 2],
      ['dong', 1],
    ],
  },
  {
    beast: 'ong',
    hero: 'ti',
    wish: { is: 'alloy', id: 'thep' },
    health: 83,
    hit: 7.4,
    loot: [['thiec', 2]],
  },
  {
    beast: 'gau-ngua',
    hero: 'man',
    wish: { is: 'heavy', n: 7 },
    health: 52,
    hit: 15.8,
    loot: [
      ['dong', 2],
      ['lim', 1],
    ],
  },
  {
    beast: 'ong-ba-muoi',
    hero: 'sau',
    wish: { is: 'element', element: 'lua' },
    health: 130,
    hit: 9.6,
    loot: [
      ['da-lua', 2],
      ['chi', 1],
    ],
  },
  {
    beast: 'coc-tia',
    hero: 'man',
    wish: { is: 'tough', n: 10 },
    health: 98,
    hit: 18.5,
    loot: [
      ['chi', 2],
      ['lim', 1],
    ],
  },
  {
    beast: 'cua-da',
    hero: 'lam',
    wish: { is: 'heavy', n: 14 },
    health: 61,
    hit: 20.8,
    loot: [
      ['noc-ran', 1],
      ['dong', 2],
    ],
  },
  {
    beast: 'ma-troi',
    hero: 'ti',
    wish: { is: 'element', element: 'thieng' },
    health: 119,
    hit: 11.7,
    loot: [['bac', 2]],
  },
  {
    beast: 'ca-sau',
    hero: 'trang',
    wish: { is: 'element', element: 'doc' },
    health: 100,
    hit: 20.3,
    loot: [
      ['bac', 1],
      ['noc-ran', 1],
    ],
  },
  {
    beast: 'ma-troi',
    hero: 'man',
    wish: { is: 'light', n: 5 },
    health: 242,
    hit: 14.5,
    loot: [
      ['bua-vang', 1],
      ['bac', 1],
    ],
  },
  {
    beast: 'thuong-luong',
    hero: 'lam',
    wish: { is: 'alloy', id: 'dong-thanh' },
    health: 142,
    hit: 17.7,
    loot: [
      ['cat-den', 2],
      ['noc-ran', 1],
    ],
  },
  {
    beast: 'doi',
    hero: 'ti',
    wish: { is: 'sharp', n: 16 },
    health: 202,
    hit: 13.2,
    loot: [
      ['cat-den', 1],
      ['may', 1],
    ],
  },
  {
    beast: 'nhen-hang',
    hero: 'sau',
    wish: { is: 'alloy', id: 'thep-hoa' },
    health: 159,
    hit: 21,
    loot: [
      ['vang', 1],
      ['da-lua', 1],
    ],
  },
  {
    beast: 'nguoi-da',
    hero: 'trang',
    wish: { is: 'heavy', n: 20 },
    health: 191,
    hit: 29.9,
    loot: [
      ['da-set', 1],
      ['cat-den', 1],
    ],
  },
  {
    beast: 'doi',
    hero: 'man',
    wish: { is: 'light', n: 6 },
    health: 306,
    hit: 16.9,
    loot: [
      ['da-set', 1],
      ['bac', 2],
    ],
  },
  {
    beast: 'bo-cap',
    hero: 'lam',
    wish: { is: 'metal', id: 'chi' },
    health: 132,
    hit: 20.2,
    loot: [
      ['huyen-thiet', 1],
      ['sung', 1],
    ],
  },
  {
    beast: 'ret-chua',
    hero: 'tham',
    wish: { is: 'tough', n: 20 },
    health: 161,
    hit: 20.1,
    loot: [['huyen-thiet', 2]],
  },
  {
    beast: 'soi-tuyet',
    hero: 'sau',
    wish: { is: 'element', element: 'lua' },
    health: 244,
    hit: 17.5,
    loot: [
      ['ngoc-bang', 1],
      ['cat-den', 1],
    ],
  },
  {
    beast: 'ma-ao-trang',
    hero: 'man',
    wish: { is: 'metal', id: 'bac' },
    health: 350,
    hit: 27,
    loot: [
      ['han-thiet', 1],
      ['bua-vang', 1],
    ],
  },
  {
    beast: 'nguoi-tuyet',
    hero: 'trang',
    wish: { is: 'alloy', id: 'huyen-cuong' },
    health: 225,
    hit: 38.2,
    loot: [
      ['huyen-thiet', 1],
      ['han-thiet', 1],
    ],
  },
  {
    beast: 'soi-tuyet',
    hero: 'ti',
    wish: { is: 'light', n: 4 },
    health: 301,
    hit: 17.6,
    loot: [
      ['vay-rong', 1],
      ['da-set', 1],
    ],
  },
  {
    beast: 'chim-bang',
    hero: 'tham',
    wish: { is: 'element', element: 'set' },
    health: 437,
    hit: 22.2,
    loot: [['van-thach', 1]],
  },
  {
    beast: 'voi-chin-nga',
    hero: 'lam',
    wish: { is: 'heavy', n: 22 },
    health: 398,
    hit: 32.5,
    loot: [
      ['van-thach', 1],
      ['ngoc-lua', 1],
    ],
  },
  {
    beast: 'tieu-quy',
    hero: 'sau',
    wish: { is: 'light', n: 7 },
    health: 468,
    hit: 21.5,
    loot: [
      ['van-thach', 1],
      ['ngoc-bang', 1],
    ],
  },
  {
    beast: 'trau-lua',
    hero: 'tham',
    wish: { is: 'element', element: 'bang' },
    health: 400,
    hit: 32.3,
    loot: [
      ['xich-dong', 1],
      ['han-thiet', 1],
    ],
  },
  {
    beast: 'tuong-xuong',
    hero: 'man',
    wish: { is: 'alloy', id: 'thep-trang' },
    health: 450,
    hit: 30.3,
    loot: [
      ['xich-dong', 1],
      ['bua-vang', 2],
    ],
  },
  {
    beast: 'tieu-quy',
    hero: 'ti',
    wish: { is: 'sharp', n: 36 },
    health: 477,
    hit: 21.2,
    loot: [
      ['ngoc-bang', 1],
      ['vay-rong', 1],
    ],
  },
  {
    beast: 'ga-lua',
    hero: 'lam',
    wish: { is: 'alloy', id: 'thien-cuong' },
    health: 506,
    hit: 25.3,
    loot: [
      ['xich-dong', 1],
      ['van-thach', 1],
    ],
  },
  {
    beast: 'chan-tinh',
    hero: 'tham',
    wish: { is: 'sharp', n: 50 },
    health: 374,
    hit: 32.6,
    loot: [
      ['xich-dong', 2],
      ['ngoc-lua', 1],
    ],
  },
];

/** What beats a level the first time pays, before the sign. */
export const coinsAt = (n: number): number => Math.round(13 + n * 1.8 + n * n * 0.07);
/** Scales a new seal brings. */
export const scalesAt = (n: number): number => 2 + Math.floor(n / PER_LAND);

/** Any level. Past the last of `ROWS` the gate never closes: beasts come back stronger each time. */
export function levelAt(n: number): Row {
  const row = ROWS[n];
  if (row) return row;
  const past = n - ROWS.length;
  const from = ROWS[ROWS.length - LATEST + ((past * 5) % LATEST)] as Row;
  return {
    beast: from.beast,
    hero: from.hero,
    wish: from.wish,
    health: Math.round(from.health * (1.3 + past * 0.07)),
    hit: Math.round(from.hit * (1.15 + past * 0.04)),
    loot: [
      [LATE[past % LATE.length] as string, 1],
      [LATE[(past + 3) % LATE.length] as string, 1],
    ],
  };
}
/** So many of the last levels come back past the end. */
const LATEST = 12;
const LATE = [
  'van-thach',
  'xich-dong',
  'huyen-thiet',
  'han-thiet',
  'ngoc-lua',
  'ngoc-bang',
  'vay-rong',
];

export const landOf = (n: number): number => Math.min(LANDS.length - 1, Math.floor(n / PER_LAND));
