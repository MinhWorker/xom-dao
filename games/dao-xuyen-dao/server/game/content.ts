/** What there is to find and to buy. Saves keep these by place or by id: add at the end only. */

/** What a cell of the ground holds. */
export const K = {
  open: 0,
  soil: 1,
  rock: 2,
  oreA: 3,
  oreB: 4,
  oil: 5,
  chest: 6,
  relic: 7,
  barrel: 8,
  gas: 9,
  sand: 10,
  lava: 11,
  brick: 12,
  cyan: 13,
  pink: 14,
  lime: 15,
  seam: 16,
  weak: 17,
  core: 18,
  gold: 19,
  pot: 20,
  /** Never in a cell: beasts struck down, in the haul. */
  beast: 21,
} as const;
export type Kind = (typeof K)[keyof typeof K];

export interface Layer {
  id: string;
  name: string;
  rows: number;
  /** Metres from the surface to its floor. */
  floor: number;
  /** Names of its two ores. */
  ores: readonly [string, string];
}

export const LAYERS: readonly Layer[] = [
  { id: 'vuon', name: 'Đất vườn', rows: 15, floor: 12, ores: ['Khoai lang', 'Củ sâm'] },
  { id: 'cat', name: 'Cát ngầm', rows: 17, floor: 60, ores: ['Sò điệp', 'Ngọc trai'] },
  { id: 'voi', name: 'Đá vôi', rows: 18, floor: 400, ores: ['Đồng', 'Thạch anh'] },
  { id: 'than', name: 'Mỏ than', rows: 20, floor: 2_000, ores: ['Than đá', 'Bạc'] },
  { id: 'thanh', name: 'Thành cổ', rows: 20, floor: 12_262, ores: ['Ngọc bích', 'Vàng'] },
  { id: 'phale', name: 'Rừng pha lê', rows: 20, floor: 150_000, ores: ['Lam ngọc', 'Kim cương'] },
  { id: 'lua', name: 'Biển lửa', rows: 20, floor: 2_900_000, ores: ['Hồng ngọc', 'Titan'] },
  { id: 'loi', name: 'Lõi', rows: 13, floor: 6_371_000, ores: ['Sắt sống', 'Mảnh sao'] },
];

/** The tool's look and which cells one strike reaches: `[ahead, aside, share of its power]`. */
export interface Tool {
  name: string;
  reach: readonly (readonly [number, number, number])[];
}
const FRONT = [0, 0, 1] as const;
export const TOOLS: readonly Tool[] = [
  { name: 'Xẻng cùn', reach: [FRONT] },
  { name: 'Cuốc chim', reach: [FRONT, [1, 0, 0.5]] },
  { name: 'Búa tạ', reach: [FRONT, [0, -1, 0.5], [0, 1, 0.5]] },
  { name: 'Khoan tay', reach: [FRONT, [1, 0, 0.8], [0, -1, 0.6], [0, 1, 0.6]] },
  { name: 'Khoan máy', reach: [FRONT, [0, -1, 1], [0, 1, 1], [1, 0, 0.8]] },
  {
    name: 'Khoan kim cương',
    reach: [FRONT, [0, -1, 1], [0, 1, 1], [1, 0, 1], [1, -1, 0.7], [1, 1, 0.7]],
  },
  {
    name: 'Khoan sao băng',
    reach: [
      FRONT,
      [0, -1, 1],
      [0, 1, 1],
      [1, 0, 1],
      [1, -1, 1],
      [1, 1, 1],
      [2, 0, 1],
      [0, -2, 0.7],
      [0, 2, 0.7],
    ],
  },
];
/** The tool changes every this many levels. */
export const TOOL_EVERY = 4;
export const toolOf = (level: number) => Math.min(TOOLS.length - 1, Math.floor(level / TOOL_EVERY));

export const UPGRADE_IDS = [
  'tool',
  'pace',
  'lamp',
  'streak',
  'price',
  'bomb',
  'blast',
  'luck',
  'mole',
  'claw',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export interface Upgrade {
  name: string;
  max: number;
  cost: number;
  rise: number;
  /** Offered once this layer has been reached. */
  from: number;
}

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  tool: { name: 'Đồ đào', max: 60, cost: 12, rise: 1.85, from: 0 },
  pace: { name: 'Tay nhanh', max: 8, cost: 30, rise: 3.1, from: 0 },
  lamp: { name: 'Đèn dầu', max: 10, cost: 22, rise: 2.7, from: 0 },
  streak: { name: 'Đà đào', max: 6, cost: 90, rise: 4.4, from: 1 },
  price: { name: 'Trả giá', max: 12, cost: 120, rise: 2.7, from: 1 },
  bomb: { name: 'Thuốc nổ', max: 5, cost: 150, rise: 6, from: 1 },
  blast: { name: 'Sức nổ', max: 8, cost: 500, rise: 3.6, from: 2 },
  luck: { name: 'Cú trời giáng', max: 8, cost: 400, rise: 3.6, from: 2 },
  mole: { name: 'Chuột chũi', max: 3, cost: 2_500, rise: 14, from: 3 },
  claw: { name: 'Vuốt chuột', max: 10, cost: 5_000, rise: 3, from: 3 },
};

/** Old things buried in the seven layers above the core, three in each: number `layer * 3 + i`. */
export const RELICS: readonly string[] = [
  'Dép tổ ong',
  'Điều khiển ti vi',
  'Ấm chè sứt vòi',
  'Thư trong chai',
  'Mỏ neo gỉ',
  'Ốc tù và',
  'Răng khủng long',
  'Bọ ba thùy',
  'Trứng hóa đá',
  'Đèn thợ mỏ',
  'Ủng một chiếc',
  'Xe goòng tí hon',
  'Nghê đá',
  'Mũi tên đồng',
  'Mặt nạ vàng',
  'Hoa đá',
  'Đàn pha lê',
  'Tim pha lê',
  'Trứng rồng',
  'Ấm trà nóng',
  'Thằn lằn lửa',
];
export const RELICS_EACH = 3;

/** What sets a kind of beast apart from the others. */
export type Nature = 'plain' | 'runner' | 'long' | 'ball' | 'thief' | 'spiky' | 'fiery';

export interface Species {
  name: string;
  nature: Nature;
  /** How many live in the layer. */
  count: number;
  /** What it takes to strike down, in cells of its layer's soil. */
  hp: number;
  /** Cells a tick, in the open and through the ground. */
  walk: number;
  burrow: number;
  /** Ticks to eat an ore, and how many fill it. */
  chew: number;
  belly: number;
  /** Cells from head to tail. */
  length: number;
  /** What striking it down pays besides what it ate, in the layer's dear ores. */
  bounty: number;
}

/** The beast of each layer above the core. */
export const BEASTS: readonly Species[] = [
  {
    ...{ name: 'Sùng đất', nature: 'plain', count: 2.2, hp: 1.6, walk: 0.05, burrow: 0.028 },
    ...{ chew: 80, belly: 5, length: 1, bounty: 0.4 },
  },
  {
    ...{ name: 'Cua cát', nature: 'runner', count: 2.4, hp: 1.3, walk: 0.11, burrow: 0.055 },
    ...{ chew: 60, belly: 5, length: 1, bounty: 0.5 },
  },
  {
    ...{ name: 'Rết đá', nature: 'long', count: 1.6, hp: 2.6, walk: 0.1, burrow: 0.06 },
    ...{ chew: 40, belly: 7, length: 5, bounty: 1 },
  },
  {
    ...{ name: 'Tê tê', nature: 'ball', count: 1.8, hp: 2, walk: 0.07, burrow: 0.045 },
    ...{ chew: 60, belly: 5, length: 1, bounty: 0.7 },
  },
  {
    ...{ name: 'Chuột cống', nature: 'thief', count: 3.6, hp: 0.9, walk: 0.13, burrow: 0.07 },
    ...{ chew: 50, belly: 3, length: 1, bounty: 0.35 },
  },
  {
    ...{ name: 'Nhím pha lê', nature: 'spiky', count: 2.4, hp: 1.9, walk: 0.06, burrow: 0.04 },
    ...{ chew: 50, belly: 6, length: 1, bounty: 0.6 },
  },
  {
    ...{ name: 'Kỳ nhông lửa', nature: 'fiery', count: 2.2, hp: 2.2, walk: 0.075, burrow: 0.04 },
    ...{ chew: 55, belly: 5, length: 1, bounty: 0.8 },
  },
];
/** How many of a kind earn its first, second and third star. */
export const TROPHIES: readonly number[] = [1, 10, 40];

export const ARTIFACT_IDS = [
  'trong',
  'mat',
  'lua',
  'trung',
  'giay',
  'set',
  'cat',
  'chuong',
  'mit',
  'neo',
  'sao',
] as const;
export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export interface Artifact {
  name: string;
  /** What it does at each level. */
  says: readonly [string, string, string];
}

export const ARTIFACTS: Record<ArtifactId, Artifact> = {
  trong: {
    name: 'Trống đồng',
    says: [
      'Cứ 12 nhát đào, trống dội một hồi làm vỡ đất xung quanh.',
      'Cứ 9 nhát đào, trống dội một hồi.',
      'Cứ 6 nhát đào, trống dội một hồi.',
    ],
  },
  mat: {
    name: 'Mắt rồng',
    says: ['Nhiều quặng hơn 40%.', 'Nhiều quặng hơn 80%.', 'Nhiều quặng hơn 120%.'],
  },
  lua: {
    name: 'Lông phượng hoàng',
    says: [
      'Dung nham không bỏng nữa mà thêm 1 giây đèn.',
      'Dung nham thêm 1,5 giây đèn.',
      'Dung nham thêm 2 giây đèn.',
    ],
  },
  trung: {
    name: 'Trứng vàng',
    says: ['3% đất thường hóa vàng.', '5% đất thường hóa vàng.', '7% đất thường hóa vàng.'],
  },
  giay: {
    name: 'Giày gió',
    says: [
      'Lao qua chỗ trống nhanh gấp đôi. Lao 3 ô rồi đập thì mạnh gấp 6.',
      'Cú lao mạnh gấp 10.',
      'Cú lao mạnh gấp 14.',
    ],
  },
  set: {
    name: 'Búa sét',
    says: [
      'Cú trời giáng phóng sét sang 4 ô gần đó.',
      'Sét sang 7 ô gần đó.',
      'Sét sang 10 ô gần đó.',
    ],
  },
  cat: {
    name: 'Đồng hồ cát',
    says: [
      'Phá đủ 25 ô thì thêm 1 giây đèn, lần sau cần nhiều hơn một chút.',
      'Mỗi lần thêm 1,5 giây đèn.',
      'Mỗi lần thêm 2 giây đèn.',
    ],
  },
  chuong: {
    name: 'Chuông gọi chuột',
    says: ['Thêm 2 chuột chũi.', 'Thêm 3 chuột chũi.', 'Thêm 4 chuột chũi.'],
  },
  mit: {
    name: 'Hạt mít nổ',
    says: ['15% quặng vỡ ra thì nổ.', '25% quặng vỡ ra thì nổ.', '35% quặng vỡ ra thì nổ.'],
  },
  neo: {
    name: 'Neo sắt',
    says: [
      'Đào thẳng một hướng, mỗi ô mạnh thêm 10%, tối đa 150%.',
      'Mỗi ô mạnh thêm 18%, tối đa 270%.',
      'Mỗi ô mạnh thêm 26%, tối đa 390%.',
    ],
  },
  sao: {
    name: 'Sao băng',
    says: [
      'Mỗi chuyến mở đầu bằng một sao băng khoan thẳng 8 hàng.',
      'Sao băng khoan 14 hàng.',
      'Sao băng khoan 20 hàng.',
    ],
  },
};
export const ARTIFACT_TOP = 3;

/** The islands on the way round, over and over. What one changes is in `quirk`. */
export const ISLANDS = [
  { id: 'dua', name: 'Đảo Dừa', quirk: '' },
  { id: 'tuyet', name: 'Đảo Tuyết', quirk: 'Đất cứng hơn, đèn cháy lâu hơn.' },
  { id: 'phao', name: 'Đảo Pháo', quirk: 'Thùng phao chôn khắp nơi.' },
  { id: 'cat', name: 'Đảo Cát', quirk: 'Tầng nào cũng có cát lún.' },
  { id: 'hoa', name: 'Đảo Hoa', quirk: 'Quặng gấp rưỡi, đèn cháy nhanh hơn.' },
  { id: 'cuop', name: 'Đảo Cướp Biển', quirk: 'Rương nhiều gấp ba.' },
] as const;
export type IslandId = (typeof ISLANDS)[number]['id'];

export const BOONS = ['xien', 'phao', 'dau', 'tien'] as const;
export type Boon = (typeof BOONS)[number];
