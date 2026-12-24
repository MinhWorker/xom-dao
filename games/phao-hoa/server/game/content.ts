/** Everything the workshop has: kinds of shell, their mixes, upgrades, secrets and places. */

/** One part of a burst: sparks (`n`), aimed sparks (`aim`), or a ring of pressure (neither). */
export interface Part {
  n?: number;
  /** Sparks sent at shells within reach. */
  aim?: number;
  /** Reach, in units. */
  far: number;
  /** How far sparks fall by their end. */
  fall?: number;
  /** Seconds. */
  life: number;
  /** Radians around straight up; a full circle without it. */
  arc?: number;
  /** Each spark ends in a small burst of this radius. */
  pop?: number;
}

export interface Kind {
  id: string;
  name: string;
  value: number;
  parts: readonly Part[];
  /** Small shells it throws out, which burst by themselves soon after. */
  brood?: number;
}

export const KINDS: readonly Kind[] = [
  { id: 'cuc', name: 'Cúc', value: 1, parts: [{ n: 8, far: 100, life: 0.8 }] },
  { id: 'lieu', name: 'Liễu', value: 2, parts: [{ n: 9, far: 84, fall: 190, life: 1.5 }] },
  { id: 'thang', name: 'Thăng thiên', value: 3, parts: [{ aim: 3, far: 330, life: 0.9 }] },
  { id: 'lach', name: 'Lách tách', value: 4, parts: [{ n: 6, far: 92, life: 0.7, pop: 42 }] },
  { id: 'dai', name: 'Đại pháo', value: 9, parts: [{ far: 165, life: 0.45 }] },
  { id: 'me', name: 'Pháo mẹ', value: 14, parts: [{ n: 6, far: 88, life: 0.6 }], brood: 3 },
];

/** What comes of a shell of one kind lit by the fire of another. */
export interface Mix {
  of: readonly [number, number];
  name: string;
  parts: readonly Part[];
  brood?: number;
}

export const MIXES: readonly Mix[] = [
  {
    of: [0, 1],
    name: 'Mưa vàng',
    parts: [
      { n: 8, far: 95, life: 0.8 },
      { n: 12, far: 125, fall: 330, life: 1.8 },
    ],
  },
  { of: [0, 2], name: 'Sao chổi', parts: [{ aim: 5, far: 330, life: 0.9, pop: 58 }] },
  { of: [0, 3], name: 'Kim cúc', parts: [{ n: 12, far: 118, life: 0.8, pop: 46 }] },
  {
    of: [0, 4],
    name: 'Mẫu đơn',
    parts: [
      { far: 150, life: 0.4 },
      { n: 16, far: 215, life: 1 },
    ],
  },
  {
    of: [1, 2],
    name: 'Đuôi phượng',
    parts: [{ n: 9, far: 330, fall: 260, life: 1.8, arc: 2.1 }],
  },
  {
    of: [1, 3],
    name: 'Thác bạc',
    parts: [{ n: 11, far: 120, fall: 250, life: 1.5, pop: 44 }],
  },
  {
    of: [1, 4],
    name: 'Dừa vàng',
    parts: [
      { far: 120, life: 0.4 },
      { n: 10, far: 230, fall: 210, life: 1.8 },
    ],
  },
  { of: [2, 3], name: 'Đàn ong', parts: [{ aim: 8, far: 260, life: 0.8, pop: 36 }] },
  {
    of: [2, 4],
    name: 'Rồng lửa',
    parts: [
      { far: 110, life: 0.35 },
      { aim: 4, far: 520, life: 1.1, pop: 92 },
    ],
  },
  {
    of: [3, 4],
    name: 'Sấm xuân',
    parts: [
      { far: 140, life: 0.4 },
      { n: 9, far: 190, life: 0.8, pop: 64 },
    ],
  },
  { of: [0, 5], name: 'Vườn cúc', parts: [{ n: 12, far: 120, life: 0.9 }], brood: 4 },
  { of: [1, 5], name: 'Mành trúc', parts: [{ n: 14, far: 150, fall: 340, life: 1.8 }], brood: 1 },
  { of: [2, 5], name: 'Bầy én', parts: [{ aim: 9, far: 330, life: 0.9 }], brood: 1 },
  {
    of: [3, 5],
    name: 'Trứng rồng',
    parts: [{ n: 9, far: 125, life: 0.8, pop: 56 }],
    brood: 2,
  },
  {
    of: [4, 5],
    name: 'Hội làng',
    parts: [
      { far: 150, life: 0.4 },
      { n: 14, far: 225, life: 1.1 },
    ],
    brood: 2,
  },
];

/** The mix of two kinds, as its place in `MIXES`; -1 when there is none. */
export const mixOf = (a: number, b: number) =>
  MIXES.findIndex(({ of: [x, y] }) => (x === a && y === b) || (x === b && y === a));

export const UPGRADE_IDS = [
  'phao',
  'day',
  'xau',
  'kep',
  'xa',
  'tia',
  'to',
  'lieu',
  'thang',
  'lach',
  'dai',
  'phoi',
  'kheo',
  'dau',
  'moi',
  'moi-to',
  'thuong',
  'vo-tay',
  'vang',
  'say',
  'me',
  'ky-luc',
  'muoi',
  'doi',
  'ngoi',
  'doan',
  'pin',
  'rai',
  'tiep',
  'quay',
  'bung',
  'giap',
  'san',
  'luoi',
  'hinh',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export interface Upgrade {
  name: string;
  /** What it gives at a level. */
  gives: (level: number) => string;
  max: number;
  /** The first level's price, and how much dearer each next is. */
  cost: number;
  grow: number;
  /** What has to be bought first. */
  needs: UpgradeId | null;
  /** Its place on its workbench, column and row; what all grows from is at `ROOT`. */
  at: readonly [number, number];
  /** On the drones' bench, where things are paid for in parts, not money. */
  drone?: true;
}

/** Where the mortar, or the first drone, stands on a workbench, which has 8 columns and 5 rows. */
export const ROOT = [3, 2] as const;

const more = (n: number, what: string) => (n ? `+${n} ${what}` : `Chưa có`);
const percent = (n: number, what: string) => `+${n}% ${what}`;

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  phao: {
    name: 'Thêm pháo',
    gives: (l) => `+${l * 4} quả trên trời`,
    max: 10,
    cost: 6,
    grow: 1.85,
    needs: null,
    at: [3, 1],
  },
  day: {
    name: 'Đầy trời',
    gives: (l) => `+${l * 8} quả trên trời`,
    max: 12,
    cost: 8000,
    grow: 3.2,
    needs: 'phao',
    at: [4, 0],
  },
  xau: {
    name: 'Dây pháo',
    gives: (l) => more(l, 'dây pháo nối ngòi'),
    max: 6,
    cost: 700,
    grow: 6,
    needs: 'phao',
    at: [2, 0],
  },
  kep: {
    name: 'Pháo kép',
    gives: (l) => `${l * 6}% quả nổ hai lần`,
    max: 5,
    cost: 600000,
    grow: 8,
    needs: 'day',
    at: [5, 0],
  },
  xa: {
    name: 'Tia bay xa',
    gives: (l) => percent(l * 5, 'tầm bay'),
    max: 8,
    cost: 10,
    grow: 3.4,
    needs: null,
    at: [3, 3],
  },
  tia: {
    name: 'Thêm tia',
    gives: (l) => `+${l} tia mỗi quả`,
    max: 6,
    cost: 60,
    grow: 6,
    needs: 'xa',
    at: [2, 3],
  },
  to: {
    name: 'Tia to',
    gives: (l) => percent(l * 8, 'bề ngang tia'),
    max: 5,
    cost: 1500,
    grow: 9,
    needs: 'tia',
    at: [1, 3],
  },
  lieu: {
    name: 'Liễu',
    gives: (l) => (l ? `Tia rủ xuống đất, tiền +${(l - 1) * 40}%` : 'Chưa có'),
    max: 5,
    cost: 35,
    grow: 9,
    needs: 'xa',
    at: [4, 3],
  },
  thang: {
    name: 'Thăng thiên',
    gives: (l) => (l ? `Tự tìm quả ở xa, tiền +${(l - 1) * 40}%` : 'Chưa có'),
    max: 5,
    cost: 900,
    grow: 8,
    needs: 'lieu',
    at: [5, 3],
  },
  lach: {
    name: 'Lách tách',
    gives: (l) => (l ? `Đầu tia nổ thêm, tiền +${(l - 1) * 40}%` : 'Chưa có'),
    max: 5,
    cost: 60000,
    grow: 9,
    needs: 'thang',
    at: [6, 3],
  },
  dai: {
    name: 'Đại pháo',
    gives: (l) => (l ? `Nổ tròn cả vùng, tiền +${(l - 1) * 40}%` : 'Chưa có'),
    max: 5,
    cost: 4000000,
    grow: 9,
    needs: 'lach',
    at: [7, 3],
  },
  phoi: {
    name: 'Phối pháo',
    gives: (l) => (l ? 'Hai loại châm nhau ra hiệu ứng mới' : 'Chưa có'),
    max: 1,
    cost: 12000,
    grow: 1,
    needs: 'thang',
    at: [5, 4],
  },
  kheo: {
    name: 'Khéo tay',
    gives: (l) => percent(l * 25, 'tiền pháo phối'),
    max: 8,
    cost: 150000,
    grow: 5,
    needs: 'phoi',
    at: [6, 4],
  },
  dau: {
    name: 'Phát đầu',
    gives: (l) => percent(l * 15, 'cỡ phát đầu'),
    max: 6,
    cost: 18,
    grow: 4.5,
    needs: null,
    at: [2, 2],
  },
  moi: {
    name: 'Mồi lửa',
    gives: (l) => more(l, 'lần châm thêm'),
    max: 5,
    cost: 150,
    grow: 14,
    needs: 'dau',
    at: [1, 2],
  },
  'moi-to': {
    name: 'Mồi to',
    gives: (l) => percent(l * 25, 'cỡ mồi lửa'),
    max: 4,
    cost: 2500,
    grow: 8,
    needs: 'moi',
    at: [0, 2],
  },
  thuong: {
    name: 'Tiền thưởng',
    gives: (l) => percent(l * 25, 'tiền'),
    max: 60,
    cost: 16,
    grow: 2.1,
    needs: null,
    at: [4, 2],
  },
  'vo-tay': {
    name: 'Vỗ tay',
    gives: (l) => `Mỗi quả trong chuỗi +${(l + 1) / 2}% tiền`,
    max: 8,
    cost: 80,
    grow: 4.6,
    needs: 'thuong',
    at: [5, 2],
  },
  vang: {
    name: 'Pháo vàng',
    gives: (l) => `${l * 2}% quả cho tiền gấp 10`,
    max: 6,
    cost: 4000,
    grow: 8,
    needs: 'vo-tay',
    at: [6, 2],
  },
  say: {
    name: 'Sấy thuốc',
    gives: (l) => `Bớt ${l * 20}% quả ẩm`,
    max: 4,
    cost: 15000,
    grow: 8,
    needs: 'to',
    at: [0, 3],
  },
  me: {
    name: 'Pháo mẹ',
    gives: (l) => (l ? `Nổ ra 3 quả con, tiền +${(l - 1) * 40}%` : 'Chưa có'),
    max: 5,
    cost: 90000000,
    grow: 8,
    needs: 'dai',
    at: [7, 4],
  },
  'ky-luc': {
    name: 'Kỷ lục',
    gives: (l) => `+${l * 5}% tiền mỗi 100 quả của chuỗi dài nhất`,
    max: 10,
    cost: 250000,
    grow: 4.5,
    needs: 'vo-tay',
    at: [5, 1],
  },
  muoi: {
    name: 'Vàng mười',
    gives: (l) => `Pháo vàng cho tiền gấp ${10 + l * 5}`,
    max: 8,
    cost: 900000,
    grow: 5,
    needs: 'vang',
    at: [7, 2],
  },
  doi: {
    name: 'Bắn đối xứng',
    gives: (l) => (l ? `Phát đầu nổ ở ${l + 1} góc trời` : 'Chưa có'),
    max: 3,
    cost: 40000,
    grow: 30,
    needs: 'dau',
    at: [2, 1],
  },
  ngoi: {
    name: 'Tàn lâu',
    gives: (l) => `Chuỗi giữ thêm ${String(l * 0.4).replace('.', ',')} giây`,
    max: 4,
    cost: 20000,
    grow: 9,
    needs: 'moi',
    at: [1, 1],
  },
  doan: {
    name: 'Drone mồi',
    gives: (l) => more(l, 'drone chở lửa đi rải'),
    max: 8,
    cost: 4,
    grow: 1.75,
    needs: null,
    at: [2, 2],
    drone: true,
  },
  pin: {
    name: 'Pin khỏe',
    gives: (l) => `Drone rải lâu thêm ${String(l * 0.4).replace('.', ',')} giây`,
    max: 5,
    cost: 8,
    grow: 2,
    needs: 'doan',
    at: [1, 2],
    drone: true,
  },
  rai: {
    name: 'Rải mạnh',
    gives: (l) => percent(l * 15, 'cỡ lửa drone rải'),
    max: 5,
    cost: 14,
    grow: 2,
    needs: 'pin',
    at: [0, 2],
    drone: true,
  },
  tiep: {
    name: 'Tiếp pháo',
    gives: (l) => (l ? `Cứ 25 quả nổ liền, drone treo thêm ${l} quả` : 'Chưa có'),
    max: 6,
    cost: 12,
    grow: 2.1,
    needs: 'doan',
    at: [2, 3],
    drone: true,
  },
  quay: {
    name: 'Drone quay phim',
    gives: (l) => percent(l * 25, 'tiền'),
    max: 24,
    cost: 3,
    grow: 1.32,
    needs: null,
    at: [4, 2],
    drone: true,
  },
  hinh: {
    name: 'Xếp hình',
    gives: (l) => (l ? `Sạch trời thì drone xếp hình, thưởng ${50 + l * 25}%` : 'Chưa có'),
    max: 6,
    cost: 10,
    grow: 1.9,
    needs: 'quay',
    at: [5, 2],
    drone: true,
  },
  giap: {
    name: 'Đầu nổ xuyên',
    gives: (l) => `Mỗi lần trúng, rồng mất ${l + 1} máu`,
    max: 5,
    cost: 5,
    grow: 2.4,
    needs: null,
    at: [3, 1],
    drone: true,
  },
  bung: {
    name: 'Nổ trong bụng',
    gives: (l) => `Quả nổ trong bụng rồng cho tiền gấp ${3 + l}`,
    max: 7,
    cost: 7,
    grow: 1.8,
    needs: 'giap',
    at: [4, 1],
    drone: true,
  },
  luoi: {
    name: 'Lưới vớt',
    gives: (l) => percent(l * 25, 'linh kiện từ rồng'),
    max: 8,
    cost: 9,
    grow: 1.8,
    needs: 'giap',
    at: [2, 1],
    drone: true,
  },
  san: {
    name: 'Dụ rồng',
    gives: (l) => `Thêm ${l} đêm có rồng mỗi năm`,
    max: 3,
    cost: 25,
    grow: 2.6,
    needs: 'giap',
    at: [3, 0],
    drone: true,
  },
};

export const RELIC_IDS = [
  'gio',
  'vong',
  'mo-hang',
  'hoi',
  'day-dai',
  'khan-dai',
  'dem-dai',
  'tan-lua',
  'cuc-kep',
  'troi-kho',
  'ngoc',
  'song-sinh',
  'lua-ba',
] as const;
export type RelicId = (typeof RELIC_IDS)[number];

/** Family secrets: one of three after each Giao thừa that reached its goal. */
export const RELICS: Record<RelicId, { name: string; text: string }> = {
  gio: { name: 'Gió lùa', text: 'Pháo trôi dần về giữa trời' },
  vong: { name: 'Tiếng vọng', text: 'Cứ 20 quả nổ liền, trời tự nổ thêm một đại pháo' },
  'mo-hang': { name: 'Mở hàng', text: '5 quả đầu mỗi đêm cho tiền gấp 20' },
  hoi: { name: 'Que diêm dài', text: 'Cứ 40 quả nổ liền được thêm một mồi lửa' },
  'day-dai': { name: 'Ngòi dài', text: 'Mỗi dây pháo dài gấp đôi, được tặng 2 dây' },
  'khan-dai': { name: 'Khán đài', text: 'Tăng 60% tiền' },
  'dem-dai': { name: 'Đêm dài', text: 'Giao thừa dài thêm 10 giây' },
  'tan-lua': { name: 'Tàn lửa', text: 'Quả nào nổ cũng rơi thêm hai đốm lửa' },
  'cuc-kep': { name: 'Cúc kép', text: 'Pháo cúc nở hai lớp cánh' },
  'troi-kho': { name: 'Trời hanh', text: 'Không còn quả pháo nào bị ẩm' },
  ngoc: { name: 'Ngọc rồng', text: 'Hạ được rồng thì linh kiện gấp đôi' },
  'song-sinh': { name: 'Song sinh', text: 'Pháo vàng nào cũng nổ hai lần' },
  'lua-ba': { name: 'Lửa ba ngọn', text: 'Mỗi mồi lửa châm ba chỗ cạnh nhau' },
};

export interface Place {
  name: string;
  /** Shells to set off by midnight of Giao thừa. */
  goal: number;
}

/** After the last, the show goes round them again, bigger each time. */
export const PLACES: readonly Place[] = [
  { name: 'Ao làng', goal: 50 },
  { name: 'Sông Hoài', goal: 130 },
  { name: 'Cầu Rồng', goal: 330 },
  { name: 'Hồ Gươm', goal: 650 },
  { name: 'Bến Bạch Đằng', goal: 950 },
  { name: 'Vịnh Hạ Long', goal: 1150 },
];

/** How the shells hang in the sky, one a night. */
export const FORMATIONS = ['rai', 'cum', 'vong', 'xoan', 'song', 'tim'] as const;
