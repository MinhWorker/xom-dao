/**
 * What there is in the house: foods, places, enemies, the nest's rooms and what a queen passes on.
 * `KINDS` is numbered in saves (`Squad.c`): add at its end only.
 */

/** Food that lies about in bits, each carried by one ant. */
interface Bits {
  name: string;
  /** Bits in a fresh heap. */
  bits: number;
}

/** Food carried whole, by as many ants as it takes. */
interface Whole {
  name: string;
  /** The strength that lifts it and what it feeds, both times its place's. */
  weight: number;
  feeds: number;
  /** How far it reaches from its middle, on the map. */
  r: number;
}

export type Food = Bits | Whole;

export const FOODS = {
  com: { name: 'Hạt cơm', bits: 12 },
  duong: { name: 'Hạt đường', bits: 16 },
  vun: { name: 'Vụn bánh mì', bits: 16 },
  dua: { name: 'Hạt dưa', bits: 14 },
  snack: { name: 'Vụn bim bim', bits: 18 },
  ngo: { name: 'Hạt ngô', bits: 14 },
  trung: { name: 'Trứng kiến lửa', bits: 26 },
  vung: { name: 'Hạt vừng', bits: 20 },
  xoi: { name: 'Hạt xôi gấc', bits: 18 },
  lac: { name: 'Hạt lạc', weight: 4, feeds: 16, r: 24 },
  ruoi: { name: 'Con ruồi', weight: 8, feeds: 34, r: 24 },
  tep: { name: 'Con tép khô', weight: 14, feeds: 62, r: 30 },
  bun: { name: 'Sợi bún', weight: 5, feeds: 20, r: 30 },
  lapxuong: { name: 'Lát lạp xưởng', weight: 11, feeds: 48, r: 27 },
  nhen: { name: 'Con nhện', weight: 9, feeds: 70, r: 30 },
  keo: { name: 'Viên kẹo dừa', weight: 6, feeds: 25, r: 29 },
  quy: { name: 'Bánh quy', weight: 12, feeds: 54, r: 36 },
  duoi: { name: 'Đuôi thạch sùng', weight: 8, feeds: 66, r: 32 },
  sau: { name: 'Con sâu xanh', weight: 6, feeds: 25, r: 32 },
  chauchau: { name: 'Con châu chấu', weight: 12, feeds: 54, r: 34 },
  nhan: { name: 'Quả nhãn', weight: 9, feeds: 39, r: 26 },
  trungcut: { name: 'Trứng cút', weight: 9, feeds: 39, r: 28 },
  cachua: { name: 'Lát cà chua', weight: 6, feeds: 25, r: 32 },
  toi: { name: 'Tép tỏi', weight: 4, feeds: 16, r: 23 },
  mut: { name: 'Mứt bí', weight: 5, feeds: 21, r: 25 },
  nem: { name: 'Cái nem rán', weight: 10, feeds: 44, r: 34 },
  chay: { name: 'Miếng cơm cháy', weight: 30, feeds: 240, r: 54 },
  dui: { name: 'Đùi gà', weight: 40, feeds: 420, r: 70 },
  kem: { name: 'Cây kem ốc quế', weight: 46, feeds: 460, r: 78 },
  xoai: { name: 'Trái xoài', weight: 56, feeds: 500, r: 72 },
  banhmi: { name: 'Ổ bánh mì', weight: 60, feeds: 540, r: 96 },
  dianem: { name: 'Đĩa nem', weight: 34, feeds: 260, r: 58 },
  diaxoi: { name: 'Đĩa xôi gấc', weight: 40, feeds: 320, r: 58 },
  gio: { name: 'Đĩa giò lụa', weight: 48, feeds: 390, r: 58 },
  banhchung: { name: 'Bánh chưng', weight: 58, feeds: 480, r: 58 },
  ga: { name: 'Con gà luộc', weight: 76, feeds: 700, r: 84 },
  mam: { name: 'Cả mâm đồng', weight: 130, feeds: 2000, r: 230 },
} as const satisfies Record<string, Food>;

export type Kind = keyof typeof FOODS;
export const KINDS = Object.keys(FOODS) as Kind[];
export const foodOf = (kind: Kind): Food => FOODS[kind];
/** The foods carried whole: the pages of the nest's book. */
export const WHOLES = KINDS.filter((kind) => 'weight' in FOODS[kind]);

/** Something ants walk around: a disc, or a rod with round ends. */
export interface Block {
  /** What the client paints there. */
  art: string;
  x: number;
  y: number;
  r: number;
  x2?: number;
  y2?: number;
}

export type FoeKind = 'nhen' | 'thachsung' | 'gacon' | 'kienlua';

export const FOES: Record<
  FoeKind,
  {
    name: string;
    /** Sits where it is, comes for the ants, or comes for their food. */
    way: 'sit' | 'hunt' | 'raid';
    /** Strength-seconds of soldiers it takes, times its place's weight. */
    hp: number;
    range: number;
    /** Seconds between two bites. */
    bite: number;
    speed: number;
    drops: Kind;
  }
> = {
  nhen: { name: 'Nhện', way: 'sit', hp: 60, range: 92, bite: 1.7, speed: 0, drops: 'nhen' },
  thachsung: {
    name: 'Thạch sùng',
    way: 'hunt',
    hp: 110,
    range: 96,
    bite: 1.4,
    speed: 130,
    drops: 'duoi',
  },
  gacon: { name: 'Gà con', way: 'hunt', hp: 130, range: 88, bite: 0.9, speed: 95, drops: 'ngo' },
  kienlua: {
    name: 'Kiến lửa',
    way: 'raid',
    hp: 80,
    range: 70,
    bite: 1.2,
    speed: 70,
    drops: 'trung',
  },
};

export interface Zone {
  id: string;
  name: string;
  /** What a bit feeds, and what weights are multiplied by. */
  feeds: number;
  weight: number;
  /** An ant's length on the map: the further from the nest, the bigger the world. */
  ant: number;
  /** What falls here, and how often against the others. */
  falls: readonly (readonly [Kind, number])[];
  trophies: readonly { kind: Kind; x: number; y: number }[];
  /** Comes up for grabs once all trophies are home. */
  last?: { kind: Kind; x: number; y: number };
  blocks: readonly Block[];
  foes: readonly { kind: FoeKind; x: number; y: number }[];
  /** What comes down on the ants; none in the first place. */
  stomp: 'dep' | 'coc' | null;
}

export const MAP = { w: 1200, h: 640 } as const;
export const NEST = { x: 84, y: 320 } as const;

export const ZONES: readonly Zone[] = [
  {
    id: 'bep',
    name: 'Góc bếp',
    feeds: 1,
    weight: 1,
    ant: 36,
    falls: [
      ['com', 5],
      ['duong', 4],
      ['lac', 3],
      ['ruoi', 2],
      ['tep', 1.5],
    ],
    trophies: [{ kind: 'chay', x: 1050, y: 180 }],
    blocks: [
      { art: 'chai', x: 520, y: 175, r: 62 },
      { art: 'nuoc', x: 640, y: 440, r: 70 },
      { art: 'nuoc', x: 715, y: 478, r: 48 },
      { art: 'hu', x: 930, y: 560, r: 58 },
      { art: 'nap', x: 860, y: 270, r: 40 },
    ],
    foes: [],
    stomp: null,
  },
  {
    id: 'gam',
    name: 'Gầm bàn ăn',
    feeds: 4,
    weight: 4,
    ant: 30,
    falls: [
      ['com', 4],
      ['vun', 5],
      ['bun', 3],
      ['lapxuong', 2],
      ['tep', 1],
    ],
    trophies: [{ kind: 'dui', x: 1060, y: 440 }],
    blocks: [
      { art: 'chan', x: 380, y: 130, r: 38 },
      { art: 'chan', x: 380, y: 510, r: 38 },
      { art: 'chan', x: 900, y: 130, r: 38 },
      { art: 'chan', x: 900, y: 510, r: 38 },
      { art: 'ghe', x: 610, y: 260, r: 24 },
      { art: 'ghe', x: 610, y: 400, r: 24 },
      { art: 'dep', x: 720, y: 575, x2: 620, y2: 590, r: 34 },
    ],
    foes: [{ kind: 'nhen', x: 760, y: 330 }],
    stomp: 'dep',
  },
  {
    id: 'khach',
    name: 'Phòng khách',
    feeds: 16,
    weight: 15,
    ant: 25,
    falls: [
      ['dua', 5],
      ['snack', 5],
      ['keo', 3],
      ['quy', 2],
      ['ruoi', 1],
    ],
    trophies: [{ kind: 'kem', x: 1050, y: 150 }],
    blocks: [
      { art: 'xe', x: 430, y: 300, x2: 520, y2: 250, r: 46 },
      { art: 'dieukhien', x: 760, y: 470, x2: 900, y2: 520, r: 32 },
      { art: 'nuoc', x: 700, y: 170, r: 62 },
      { art: 'nuoc', x: 765, y: 135, r: 42 },
      { art: 'bong', x: 460, y: 530, r: 52 },
      { art: 'but', x: 900, y: 300, x2: 1040, y2: 330, r: 13 },
    ],
    foes: [
      { kind: 'thachsung', x: 1230, y: 330 },
      { kind: 'nhen', x: 640, y: 350 },
    ],
    stomp: 'dep',
  },
  {
    id: 'san',
    name: 'Ngoài sân',
    feeds: 62,
    weight: 52,
    ant: 21,
    falls: [
      ['ngo', 6],
      ['duong', 2],
      ['sau', 3],
      ['nhan', 3],
      ['chauchau', 2],
    ],
    trophies: [{ kind: 'xoai', x: 1040, y: 470 }],
    blocks: [
      { art: 'chau', x: 480, y: 160, r: 84 },
      { art: 'nuoc', x: 560, y: 480, r: 76 },
      { art: 'nuoc', x: 650, y: 520, r: 54 },
      { art: 'da', x: 800, y: 330, r: 46 },
      { art: 'da', x: 868, y: 370, r: 30 },
      { art: 'choi', x: 820, y: 90, x2: 1010, y2: 60, r: 26 },
    ],
    foes: [
      { kind: 'kienlua', x: 1130, y: 90 },
      { kind: 'gacon', x: 1230, y: 560 },
    ],
    stomp: 'dep',
  },
  {
    id: 'ban',
    name: 'Bàn bếp',
    feeds: 230,
    weight: 170,
    ant: 17,
    falls: [
      ['vung', 5],
      ['vun', 5],
      ['toi', 3],
      ['cachua', 3],
      ['trungcut', 2],
    ],
    trophies: [{ kind: 'banhmi', x: 1010, y: 200 }],
    blocks: [
      { art: 'dao', x: 420, y: 480, x2: 690, y2: 540, r: 24 },
      { art: 'bat', x: 640, y: 180, r: 86 },
      { art: 'nuoc', x: 850, y: 420, r: 58 },
      { art: 'nuoc', x: 905, y: 460, r: 38 },
      { art: 'hu', x: 390, y: 190, r: 52 },
    ],
    foes: [
      { kind: 'thachsung', x: 600, y: -40 },
      { kind: 'kienlua', x: 1130, y: 560 },
    ],
    stomp: 'coc',
  },
  {
    id: 'mam',
    name: 'Mâm cỗ',
    feeds: 850,
    weight: 520,
    ant: 14,
    falls: [
      ['xoi', 6],
      ['dua', 4],
      ['mut', 3],
      ['nem', 3],
      ['nhan', 2],
    ],
    trophies: [
      { kind: 'dianem', x: 770, y: 205 },
      { kind: 'diaxoi', x: 700, y: 355 },
      { kind: 'gio', x: 800, y: 465 },
      { kind: 'banhchung', x: 960, y: 435 },
      { kind: 'ga', x: 900, y: 285 },
    ],
    last: { kind: 'mam', x: 850, y: 325 },
    blocks: [
      { art: 'bat', x: 440, y: 110, r: 50 },
      { art: 'bat', x: 440, y: 530, r: 50 },
      { art: 'dua', x: 530, y: 590, x2: 350, y2: 606, r: 9 },
      { art: 'dua', x: 350, y: 34, x2: 530, y2: 50, r: 9 },
    ],
    foes: [
      { kind: 'thachsung', x: 1230, y: 60 },
      { kind: 'nhen', x: 1130, y: 560 },
    ],
    stomp: 'coc',
  },
];

export interface Room {
  name: string;
  cost: number;
  rise: number;
  max: number;
  /** The place that must be open for it to be dug. */
  zone: number;
}

export const ROOMS = {
  tho: { name: 'Phòng ấp', cost: 6, rise: 1.68, max: 45, zone: 0 },
  ham: { name: 'Phòng mài hàm', cost: 24, rise: 2.35, max: 30, zone: 0 },
  chan: { name: 'Phòng luyện chân', cost: 40, rise: 2.8, max: 20, zone: 0 },
  cua: { name: 'Cửa tổ', cost: 14, rise: 2.7, max: 14, zone: 0 },
  mui: { name: 'Kho mùi', cost: 70, rise: 16, max: 4, zone: 0 },
  chua: { name: 'Phòng kiến chúa', cost: 90, rise: 4, max: 12, zone: 0 },
  linh: { name: 'Trại lính', cost: 200, rise: 1.9, max: 35, zone: 1 },
  trinhsat: { name: 'Chòi trinh sát', cost: 400, rise: 12, max: 5, zone: 1 },
} as const satisfies Record<string, Room>;

export type RoomId = keyof typeof ROOMS;
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];

export const PERKS = {
  dong: { name: 'Trứng sinh đôi', says: 'Thêm 30% kiến', cost: 1, max: 10 },
  khoe: { name: 'Hàm gia truyền', says: 'Kiến khỏe thêm 35%', cost: 1, max: 10 },
  thom: { name: 'Mũi thính', says: 'Mồi bổ thêm 40%', cost: 1, max: 10 },
  dan: { name: 'Kiến dẫn đường', says: 'Chòi trinh sát có sẵn thêm 1 cấp', cost: 3, max: 3 },
  mat: { name: 'Thích đồ ngọt', says: 'Mật ong rơi nhiều hơn, say lâu hơn', cost: 2, max: 4 },
  vo: { name: 'Vỏ dày', says: 'Kiến choáng tỉnh nhanh gấp rưỡi', cost: 2, max: 3 },
  von: { name: 'Của để dành', says: 'Tổ mới có sẵn nhiều mồi hơn', cost: 1, max: 6 },
  mo: { name: 'Nhớ đường cũ', says: 'Tổ mới mở sẵn thêm 1 khu', cost: 5, max: 4 },
} as const;

export type PerkId = keyof typeof PERKS;
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
