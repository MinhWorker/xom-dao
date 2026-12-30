/**
 * All there is in Nỏ Thần: weapons, what can be built, monsters, places, the bronze drum of upgrades and the
 * turtle's shell. Saves know foes, lands and towers by their place in these lists: add at the end only.
 */

/** What a blow is made of; a foe may take more or less of one. */
export type Harm = 'ten' | 'da' | 'lua' | 'set';

export const ARM_IDS = ['no', 'da', 'lua', 'set'] as const;
export type ArmId = (typeof ARM_IDS)[number];

export interface Arm {
  name: string;
  says: string;
  harm: Harm;
  damage: number;
  /** Shots a second. */
  rate: number;
}

/** What the player aims. Only one is up at a time. */
export const ARMS: Record<ArmId, Arm> = {
  no: {
    name: 'Nỏ Liên Châu',
    says: 'Bắn nhanh, bay xa, trúng cả quái bay.',
    harm: 'ten',
    damage: 6,
    rate: 3.2,
  },
  da: {
    name: 'Máy bắn đá',
    says: 'Ném đá trúng chỗ con trỏ, nổ cả vùng. Không trúng quái bay.',
    harm: 'da',
    damage: 26,
    rate: 0.8,
  },
  lua: {
    name: 'Hoả hổ',
    says: 'Phun lửa tầm gần, đốt cháy quái và rãnh dầu.',
    harm: 'lua',
    damage: 3.4,
    rate: 6,
  },
  set: {
    name: 'Trống sấm',
    says: 'Gọi sét xuống gần con trỏ, lan sang con bên cạnh. Quái ướt đau gấp đôi.',
    harm: 'set',
    damage: 15,
    rate: 1.5,
  },
};

export const LAND_IDS = ['luy', 'hao', 'chong', 'dau', 'go'] as const;
export type LandId = (typeof LAND_IDS)[number];
export const TOWER_IDS = ['choi', 'coi', 'be', 'chieng', 'voi'] as const;
export type TowerId = (typeof TOWER_IDS)[number];
export type BuildId = LandId | TowerId;
export const BUILD_IDS = [...LAND_IDS, ...TOWER_IDS] as const;

export interface Build {
  name: string;
  says: string;
  cost: number;
  /** Each one more of its kind costs this many times the last. */
  grow: number;
  /** The upgrade that teaches it, and says how many may stand. */
  needs: NodeId;
  /** What it stands before it breaks; 0 for what cannot be broken. */
  hp: number;
}

export const BUILDS: Record<BuildId, Build> = {
  luy: {
    name: 'Luỹ đất',
    says: 'Chặn đường. Quái đi vòng, bí lối thì phá luỹ.',
    ...{ cost: 9, grow: 1.05, needs: 'luy', hp: 60 },
  },
  hao: {
    name: 'Hào nước',
    says: 'Quái lội chậm hẳn lại, bị ướt nên sợ sét.',
    ...{ cost: 12, grow: 1.05, needs: 'hao', hp: 0 },
  },
  chong: {
    name: 'Bãi chông',
    says: 'Quái giẫm lên là đau.',
    ...{ cost: 14, grow: 1.055, needs: 'chong', hp: 0 },
  },
  dau: {
    name: 'Rãnh dầu',
    says: 'Gặp lửa là bùng cháy, lan sang rãnh kế bên.',
    ...{ cost: 22, grow: 1.055, needs: 'dau', hp: 0 },
  },
  go: {
    name: 'Gò cao',
    says: 'Vũ khí phụ đặt trên gò bắn xa và mạnh hơn.',
    ...{ cost: 40, grow: 1.16, needs: 'go', hp: 0 },
  },
  choi: {
    name: 'Chòi cung',
    says: 'Bắn từng con một, trúng cả quái bay.',
    ...{ cost: 30, grow: 1.6, needs: 'choi', hp: 90 },
  },
  coi: {
    name: 'Cối đá',
    says: 'Ném đá vào chỗ quái đông.',
    ...{ cost: 120, grow: 1.6, needs: 'coi', hp: 110 },
  },
  be: {
    name: 'Bễ lửa',
    says: 'Đốt mọi thứ sát bên, mồi cháy rãnh dầu.',
    ...{ cost: 220, grow: 1.6, needs: 'be', hp: 130 },
  },
  chieng: {
    name: 'Chiêng đồng',
    says: 'Từng hồi chiêng làm quái choáng và chậm lại.',
    ...{ cost: 300, grow: 1.7, needs: 'chieng', hp: 110 },
  },
  voi: {
    name: 'Chuồng voi',
    says: 'Thả voi húc dọc cả hàng, hất quái lùi lại.',
    ...{ cost: 1200, grow: 1.9, needs: 'voi', hp: 200 },
  },
};

export interface Tower {
  harm: Harm;
  damage: number;
  /** Shots a second. */
  rate: number;
  range: number;
}
export const TOWERS: Record<TowerId, Tower> = {
  choi: { harm: 'ten', damage: 5, rate: 1.3, range: 4.8 },
  coi: { harm: 'da', damage: 17, rate: 0.45, range: 6.4 },
  be: { harm: 'lua', damage: 5, rate: 2, range: 2.4 },
  chieng: { harm: 'set', damage: 8, rate: 0.36, range: 3.4 },
  voi: { harm: 'da', damage: 46, rate: 0.09, range: 40 },
};

/** How a foe gets to the wall: around, through, swimming, over things, or in the air. */
export type Gait = 'walk' | 'ram' | 'swim' | 'hop' | 'fly';
export type Skill = 'heal' | 'call' | 'jam' | 'dash' | 'crow';

export interface Foe {
  id: string;
  name: string;
  says: string;
  hp: number;
  /** Cells a second. */
  speed: number;
  /** To the wall or what is in the way, each second. */
  bite: number;
  bounty: number;
  r: number;
  gait: Gait;
  /** The share of each kind of harm it takes, where not all. */
  takes?: Partial<Record<Harm, number>>;
  /** From which night on it comes, and its share of a night's budget. */
  from: number;
  weight: number;
  boss?: boolean;
  skill?: { what: Skill; every: number; calls?: string; n?: number };
}

export const FOES: readonly Foe[] = [
  {
    ...{ id: 'quy', name: 'Quỷ lùn', says: 'Đông và lì, đi vòng qua luỹ.' },
    ...{ hp: 15, speed: 1.05, bite: 4, bounty: 4, r: 0.34, gait: 'walk', from: 1, weight: 1 },
  },
  {
    ...{ id: 'chuot', name: 'Chuột tinh', says: 'Yếu nhưng chạy rất nhanh, đi cả đàn.' },
    ...{ hp: 7, speed: 2.1, bite: 2, bounty: 2, r: 0.26, gait: 'walk', from: 3, weight: 0.55 },
  },
  {
    ...{ id: 'doi', name: 'Dơi ma', says: 'Bay qua mọi địa hình. Đá không ném tới.' },
    ...{ hp: 11, speed: 1.45, bite: 3, bounty: 4, r: 0.32, gait: 'fly', from: 5, weight: 1 },
  },
  {
    ...{ id: 'heo', name: 'Heo nanh', says: 'Húc thẳng qua luỹ, phá rất khoẻ.' },
    ...{ hp: 64, speed: 0.9, bite: 14, bounty: 13, r: 0.46, gait: 'ram', from: 7, weight: 3 },
  },
  {
    ...{ id: 'ran', name: 'Rắn nước', says: 'Gặp hào là bơi nhanh hơn. Sợ sét.' },
    ...{ hp: 30, speed: 1.3, bite: 5, bounty: 7, r: 0.34, gait: 'swim', from: 11, weight: 1.7 },
    takes: { set: 1.6 },
  },
  {
    ...{ id: 'coc', name: 'Cóc tía', says: 'Nhảy qua luỹ và vũ khí phụ.' },
    ...{ hp: 42, speed: 1.1, bite: 7, bounty: 9, r: 0.4, gait: 'hop', from: 13, weight: 2.1 },
  },
  {
    ...{ id: 'cua', name: 'Cua đá', says: 'Mai cứng, tên bật ra. Dùng đá hoặc sét.' },
    ...{ hp: 85, speed: 0.72, bite: 10, bounty: 15, r: 0.46, gait: 'walk', from: 16, weight: 3.2 },
    takes: { ten: 0.35, set: 1.4, da: 1.3 },
  },
  {
    ...{ id: 'mo', name: 'Thầy mo', says: 'Đi sau, chữa lành cho cả bọn. Bắn trước!' },
    ...{ hp: 55, speed: 0.85, bite: 4, bounty: 16, r: 0.36, gait: 'walk', from: 21, weight: 3 },
    skill: { what: 'heal', every: 2.5 },
  },
  {
    ...{ id: 'cay', name: 'Ma cây', says: 'Chậm, trâu, gỗ khô nên rất sợ lửa.' },
    ...{ hp: 210, speed: 0.5, bite: 22, bounty: 30, r: 0.55, gait: 'ram', from: 23, weight: 6.5 },
    takes: { lua: 2.6, ten: 0.7 },
  },
  {
    ...{ id: 'cao', name: 'Cáo ma', says: 'Con của Hồ Tinh, nhanh và khôn.' },
    ...{ hp: 24, speed: 1.7, bite: 5, bounty: 6, r: 0.32, gait: 'walk', from: 26, weight: 1.6 },
  },
  {
    ...{ id: 'ho', name: 'Hồ Tinh', says: 'Cáo chín đuôi, gọi đàn cáo ma ra giúp.' },
    ...{ hp: 560, speed: 0.55, bite: 26, bounty: 150, r: 0.95, gait: 'walk', from: 10, weight: 0 },
    ...{ boss: true, skill: { what: 'call', every: 7, calls: 'cao', n: 3 } },
  },
  {
    ...{ id: 'ngu', name: 'Ngư Tinh', says: 'Cá thành tinh, phun nước làm vũ khí phụ tắt ngóm.' },
    ...{ hp: 800, speed: 0.5, bite: 30, bounty: 200, r: 1.05, gait: 'swim', from: 20, weight: 0 },
    takes: { set: 1.5, lua: 0.6 },
    ...{ boss: true, skill: { what: 'jam', every: 6, n: 3 } },
  },
  {
    ...{ id: 'moc', name: 'Mộc Tinh', says: 'Cây nghìn năm, tự lành và gọi ma cây.' },
    ...{ hp: 1050, speed: 0.36, bite: 48, bounty: 260, r: 1.15, gait: 'ram', from: 30, weight: 0 },
    takes: { lua: 1.7, ten: 0.8 },
    ...{ boss: true, skill: { what: 'call', every: 10, calls: 'cay', n: 1 } },
  },
  {
    ...{ id: 'thuong', name: 'Thuồng Luồng', says: 'Lướt nhanh từng chặp, gặp nước càng dữ.' },
    ...{ hp: 1100, speed: 0.5, bite: 40, bounty: 300, r: 1.05, gait: 'swim', from: 40, weight: 0 },
    takes: { set: 1.4 },
    ...{ boss: true, skill: { what: 'dash', every: 7 } },
  },
  {
    ...{
      id: 'ke',
      name: 'Bạch Kê Tinh',
      says: 'Gà trắng nghìn năm. Nó gáy là mọi vũ khí phụ đứng im.',
    },
    ...{ hp: 1400, speed: 0.5, bite: 50, bounty: 400, r: 1.15, gait: 'hop', from: 50, weight: 0 },
    ...{ boss: true, skill: { what: 'crow', every: 9, calls: 'doi', n: 4 } },
  },
];
export const foeOf = (kind: number): Foe => FOES[kind] ?? (FOES[0] as Foe);
export const kindOf = (id: string): number => FOES.findIndex((foe) => foe.id === id);

export interface Place {
  name: string;
  says: string;
  boss: string;
  /** `.` open ground, `#` rock or trees nothing passes, `~` water that was always there. */
  map: readonly string[];
}

/** Ten nights each, with a boss on the tenth; past the last they come round again. */
export const PLACES: readonly Place[] = [
  {
    name: 'Đồng Cổ Loa',
    says: 'Ruộng trống trước cổng thành.',
    boss: 'ho',
    map: [
      '..........................',
      '..........................',
      '..................#.......',
      '.........#................',
      '..........................',
      '..........................',
      '...............#..........',
      '..........................',
      '..........................',
      '...........#..............',
      '....................#.....',
      '..........................',
    ],
  },
  {
    name: 'Bến Hoàng Giang',
    says: 'Sông chảy ngang, có hai chỗ cạn.',
    boss: 'ngu',
    map: [
      '..............~~..........',
      '..............~~..........',
      '.............~~...........',
      '........#.................',
      '.............~~.....#.....',
      '............~~............',
      '............~~............',
      '.............~~...........',
      '..........................',
      '.........#...~~...........',
      '..............~~....#.....',
      '..............~~..........',
    ],
  },
  {
    name: 'Rừng tre',
    says: 'Bụi tre chia bãi thành nhiều lối.',
    boss: 'moc',
    map: [
      '..........##..............',
      '..........................',
      '.......#........##........',
      '................##........',
      '...........#..............',
      '...........#........#.....',
      '...........#..............',
      '................#.........',
      '................##........',
      '.......#..................',
      '....................#.....',
      '...........##.............',
    ],
  },
  {
    name: 'Đầm Cả',
    says: 'Đầm lầy loang lổ, quái nước nhiều.',
    boss: 'thuong',
    map: [
      '..........~~~.............',
      '...........~~......~~.....',
      '..................~~~.....',
      '.......~~.................',
      '.......~~~....#...........',
      '.............~~~..........',
      '.............~~~~....#....',
      '.........#................',
      '..........................',
      '.......~~........~~~......',
      '......~~~.........~~......',
      '............#.............',
    ],
  },
  {
    name: 'Núi Thất Diệu',
    says: 'Khe núi hẹp, sào huyệt của Bạch Kê Tinh.',
    boss: 'ke',
    map: [
      '.........###......###.....',
      '..........##.......#......',
      '..........................',
      '.......#.......#..........',
      '...............##.........',
      '..........................',
      '...........#..........#...',
      '...........##.............',
      '..........................',
      '.................#........',
      '.......#..........##......',
      '.......##....#...####.....',
    ],
  },
];

export const NODE_IDS = [
  'ren',
  'nhanh',
  'chum',
  'xuyen',
  'hiem',
  'da',
  'tang',
  'lua',
  'dam',
  'set',
  'lan',
  'than',
  'manh',
  'choi',
  'coi',
  'be',
  'chieng',
  'voi',
  'tho',
  'gap',
  'xa',
  'luy',
  'nen',
  'hao',
  'sau',
  'chong',
  'sat',
  'dau',
  'go',
  're',
  'thanh',
  'va',
  'gai',
  'thu',
  'kho',
  'vet',
] as const;
export type NodeId = (typeof NODE_IDS)[number];

/** The four quarters of the drum. */
export type Quarter = 'chinh' | 'phu' | 'dat' | 'thanh';
export const QUARTERS: Record<Quarter, string> = {
  chinh: 'Vũ khí chính',
  phu: 'Vũ khí phụ',
  dat: 'Địa hình',
  thanh: 'Thành và đồng',
};

export interface Node {
  name: string;
  says: string;
  quarter: Quarter;
  cost: number;
  grow: number;
  max: number;
  needs: readonly NodeId[];
  /** What a rank adds up to, as it is written; without it the node opens something. */
  by?: { each: number; as: 'times' | 'plus' | 'percent' | 'seconds' };
  /** How many of its build may stand: at the first rank, and with each one after. */
  room?: { first: number; more: number };
}

const FOREVER = 999;
export const NODES: Record<NodeId, Node> = {
  ren: {
    ...{ name: 'Rèn mũi đồng', says: 'Sát thương vũ khí chính', quarter: 'chinh' },
    ...{ cost: 12, grow: 1.3, max: FOREVER, needs: [], by: { each: 1.16, as: 'times' } },
  },
  nhanh: {
    ...{ name: 'Lẫy trơn', says: 'Vũ khí chính bắn nhanh hơn', quarter: 'chinh' },
    ...{ cost: 30, grow: 1.75, max: 8, needs: ['ren'], by: { each: 0.1, as: 'percent' } },
  },
  chum: {
    ...{ name: 'Tên chùm', says: 'Số tên mỗi lần nỏ bắn thêm', quarter: 'chinh' },
    ...{ cost: 140, grow: 5.5, max: 4, needs: ['nhanh'], by: { each: 1, as: 'plus' } },
  },
  xuyen: {
    ...{ name: 'Mũi ba cạnh', says: 'Số quái mỗi mũi tên xuyên thêm', quarter: 'chinh' },
    ...{ cost: 90, grow: 4, max: 4, needs: ['nhanh'], by: { each: 1, as: 'plus' } },
  },
  hiem: {
    ...{ name: 'Nhắm hiểm', says: 'Cơ hội trúng chỗ hiểm, đau gấp 3', quarter: 'chinh' },
    ...{ cost: 160, grow: 2, max: 8, needs: ['ren'], by: { each: 0.04, as: 'percent' } },
  },
  da: {
    ...{ name: 'Máy bắn đá', says: 'Mở vũ khí chính: máy bắn đá', quarter: 'chinh' },
    ...{ cost: 180, grow: 1, max: 1, needs: ['ren'] },
  },
  tang: {
    ...{ name: 'Đá tảng', says: 'Đá của máy và cối nổ rộng hơn', quarter: 'chinh' },
    ...{ cost: 300, grow: 2.3, max: 5, needs: ['da'], by: { each: 0.12, as: 'percent' } },
  },
  lua: {
    ...{ name: 'Hoả hổ', says: 'Mở vũ khí chính: hoả hổ', quarter: 'chinh' },
    ...{ cost: 1100, grow: 1, max: 1, needs: ['da'] },
  },
  dam: {
    ...{ name: 'Dầu rái', says: 'Lửa cháy đau hơn, cháy lâu hơn', quarter: 'chinh' },
    ...{ cost: 1500, grow: 2.2, max: 6, needs: ['lua'], by: { each: 0.25, as: 'percent' } },
  },
  set: {
    ...{ name: 'Trống sấm', says: 'Mở vũ khí chính: trống sấm', quarter: 'chinh' },
    ...{ cost: 6000, grow: 1, max: 1, needs: ['lua'] },
  },
  lan: {
    ...{ name: 'Sấm rền', says: 'Số quái sét lan sang thêm', quarter: 'chinh' },
    ...{ cost: 9000, grow: 2.6, max: 5, needs: ['set'], by: { each: 1, as: 'plus' } },
  },
  than: {
    ...{ name: 'Vạn Tiễn', says: 'Mở tuyệt kỹ: bão tên vàng khi đầy khí', quarter: 'chinh' },
    ...{ cost: 420, grow: 1, max: 1, needs: ['chum', 'xuyen'] },
  },
  manh: {
    ...{ name: 'Vạn Tiễn dài hơi', says: 'Bão tên kéo dài thêm', quarter: 'chinh' },
    ...{ cost: 1200, grow: 2.6, max: 6, needs: ['than'], by: { each: 0.6, as: 'seconds' } },
  },
  choi: {
    ...{ name: 'Chòi cung', says: 'Số chòi cung được dựng', quarter: 'phu' },
    ...{ cost: 25, grow: 4.2, max: 4, needs: [] },
    room: { first: 3, more: 1 },
  },
  coi: {
    ...{ name: 'Cối đá', says: 'Số cối đá được dựng', quarter: 'phu' },
    ...{ cost: 170, grow: 3.6, max: 4, needs: ['choi'] },
    room: { first: 2, more: 1 },
  },
  be: {
    ...{ name: 'Bễ lửa', says: 'Số bễ lửa được dựng', quarter: 'phu' },
    ...{ cost: 700, grow: 3.2, max: 4, needs: ['coi'] },
    room: { first: 1, more: 1 },
  },
  chieng: {
    ...{ name: 'Chiêng đồng', says: 'Số chiêng đồng được dựng', quarter: 'phu' },
    ...{ cost: 1600, grow: 3, max: 4, needs: ['coi'] },
    room: { first: 1, more: 1 },
  },
  voi: {
    ...{ name: 'Chuồng voi', says: 'Số chuồng voi được dựng', quarter: 'phu' },
    ...{ cost: 7000, grow: 5, max: 3, needs: ['be', 'chieng'] },
    room: { first: 1, more: 1 },
  },
  tho: {
    ...{ name: 'Thợ lành nghề', says: 'Sát thương vũ khí phụ', quarter: 'phu' },
    ...{ cost: 35, grow: 1.32, max: FOREVER, needs: ['choi'], by: { each: 1.16, as: 'times' } },
  },
  gap: {
    ...{ name: 'Gấp tay', says: 'Vũ khí phụ bắn nhanh hơn', quarter: 'phu' },
    ...{ cost: 120, grow: 1.9, max: 8, needs: ['tho'], by: { each: 0.1, as: 'percent' } },
  },
  xa: {
    ...{ name: 'Mắt tinh', says: 'Vũ khí phụ bắn xa hơn', quarter: 'phu' },
    ...{ cost: 200, grow: 2.2, max: 5, needs: ['tho'], by: { each: 0.08, as: 'percent' } },
  },
  luy: {
    ...{ name: 'Luỹ đất', says: 'Số ô luỹ đất được đắp', quarter: 'dat' },
    ...{ cost: 20, grow: 3.6, max: 4, needs: [] },
    room: { first: 8, more: 4 },
  },
  nen: {
    ...{ name: 'Nện chặt', says: 'Luỹ và vũ khí phụ bền hơn', quarter: 'dat' },
    ...{ cost: 60, grow: 1.45, max: FOREVER, needs: ['luy'], by: { each: 1.22, as: 'times' } },
  },
  hao: {
    ...{ name: 'Hào nước', says: 'Số ô hào nước được đào', quarter: 'dat' },
    ...{ cost: 80, grow: 3, max: 5, needs: ['luy'] },
    room: { first: 4, more: 2 },
  },
  sau: {
    ...{ name: 'Đào sâu', says: 'Hào làm quái chậm thêm', quarter: 'dat' },
    ...{ cost: 200, grow: 2.4, max: 5, needs: ['hao'], by: { each: 0.05, as: 'percent' } },
  },
  chong: {
    ...{ name: 'Bãi chông', says: 'Số ô chông được cắm', quarter: 'dat' },
    ...{ cost: 130, grow: 3, max: 5, needs: ['luy'] },
    room: { first: 4, more: 2 },
  },
  sat: {
    ...{ name: 'Chông sắt', says: 'Sát thương bãi chông', quarter: 'dat' },
    ...{ cost: 150, grow: 1.36, max: FOREVER, needs: ['chong'], by: { each: 1.2, as: 'times' } },
  },
  dau: {
    ...{ name: 'Rãnh dầu', says: 'Số ô rãnh dầu được đào', quarter: 'dat' },
    ...{ cost: 900, grow: 2.6, max: 5, needs: ['hao', 'chong'] },
    room: { first: 4, more: 2 },
  },
  go: {
    ...{ name: 'Gò cao', says: 'Số gò cao được đắp', quarter: 'dat' },
    ...{ cost: 500, grow: 2.8, max: 5, needs: ['nen'] },
    room: { first: 2, more: 1 },
  },
  re: {
    ...{ name: 'Dân công', says: 'Xây dựng rẻ hơn', quarter: 'dat' },
    ...{ cost: 260, grow: 2.1, max: 6, needs: ['luy'], by: { each: 0.07, as: 'percent' } },
  },
  thanh: {
    ...{ name: 'Xây đá ong', says: 'Thành bền hơn', quarter: 'thanh' },
    ...{ cost: 18, grow: 1.34, max: FOREVER, needs: [], by: { each: 1.2, as: 'times' } },
  },
  va: {
    ...{ name: 'Đội vá thành', says: 'Mỗi giây thành tự lành', quarter: 'thanh' },
    ...{ cost: 110, grow: 2.1, max: 8, needs: ['thanh'], by: { each: 0.0025, as: 'percent' } },
  },
  gai: {
    ...{ name: 'Tường gai', says: 'Quái cắn thành bị đâm lại', quarter: 'thanh' },
    ...{ cost: 240, grow: 1.7, max: 12, needs: ['thanh'], by: { each: 1, as: 'plus' } },
  },
  thu: {
    ...{ name: 'Lò đúc', says: 'Đồng nhặt từ quái nhiều hơn', quarter: 'thanh' },
    ...{ cost: 40, grow: 1.6, max: 20, needs: [], by: { each: 0.1, as: 'percent' } },
  },
  kho: {
    ...{ name: 'Kho đồng', says: 'Thưởng thêm khi giữ được đêm', quarter: 'thanh' },
    ...{ cost: 150, grow: 1.9, max: 10, needs: ['thu'], by: { each: 0.2, as: 'percent' } },
  },
  vet: {
    ...{ name: 'Vét chiến trường', says: 'Cơ hội quái rơi gấp 5 đồng', quarter: 'thanh' },
    ...{ cost: 400, grow: 2.2, max: 6, needs: ['thu'], by: { each: 0.02, as: 'percent' } },
  },
};

export const PERK_IDS = [
  'tim',
  'kim',
  'mong',
  'vay',
  'bung',
  'nhac',
  'mat',
  'truoc',
  'nho',
  'cong',
  'gan',
  'duoi',
  'chan',
] as const;
export type PerkId = (typeof PERK_IDS)[number];

export interface Perk {
  name: string;
  says: string;
  cost: number;
  grow: number;
  max: number;
}
/** The thirteen scutes of the golden turtle's shell, bought with claws and kept for ever. */
export const PERKS: Record<PerkId, Perk> = {
  tim: { name: 'Móng rùa', says: 'Mọi sát thương +25%', cost: 1, grow: 1.35, max: FOREVER },
  kim: { name: 'Lẫy vàng', says: 'Vũ khí chính +40% sát thương', cost: 2, grow: 1.5, max: 20 },
  mong: { name: 'Thợ theo rùa', says: 'Vũ khí phụ +40% sát thương', cost: 2, grow: 1.5, max: 20 },
  vay: { name: 'Vảy cứng', says: 'Thành bền thêm 50%', cost: 1, grow: 1.6, max: 20 },
  bung: { name: 'Bụng đồng', says: 'Đồng nhặt được +30%', cost: 1, grow: 1.6, max: 20 },
  nhac: {
    ...{ name: 'Mắt rùa', says: 'Không cầm nỏ thì rùa nhắm hộ, tự vào đêm sau' },
    ...{ cost: 3, grow: 1, max: 1 },
  },
  mat: { name: 'Đêm ngắn', says: 'Mở nút cho đêm trôi nhanh gấp đôi', cost: 2, grow: 1, max: 1 },
  truoc: {
    ...{ name: 'Đường tắt', says: 'Xây lại thành thì bắt đầu muộn hơn 5 đêm' },
    ...{ cost: 4, grow: 2.2, max: 7 },
  },
  nho: { name: 'Nhớ nghề', says: 'Giữ lại mọi thứ đã mở khoá', cost: 6, grow: 1, max: 1 },
  cong: { name: 'Của để dành', says: 'Vốn ban đầu gấp 5', cost: 1, grow: 1.9, max: 8 },
  gan: { name: 'Gan lì', says: 'Trùm đau thêm 20%', cost: 2, grow: 1.6, max: 10 },
  duoi: { name: 'Khí thần', says: 'Vạn Tiễn đầy khí nhanh hơn 20%', cost: 2, grow: 1.7, max: 8 },
  chan: { name: 'Đất quen', says: 'Đắp luỹ, đào hào rẻ hơn 10%', cost: 1, grow: 1.7, max: 5 },
};
