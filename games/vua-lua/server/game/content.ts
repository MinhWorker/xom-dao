/**
 * Everything Vựa Lúa is made of: goods, crops, workshops, upgrades, customers, goals. Money is in
 * thousands of đồng, times in seconds. The rules only read these tables, so balance is tuned here;
 * `npm run simulate -w @xomdao/game-vua-lua` shows what a change does to the pace.
 */

export const ITEMS = {
  'lua-te': { name: 'Lúa tẻ', price: 2, kind: 'lua' },
  'lua-nep': { name: 'Lúa nếp', price: 3.2, kind: 'lua' },
  'lua-thom': { name: 'Lúa thơm', price: 5.5, kind: 'lua' },
  'lua-st': { name: 'Lúa ST25', price: 10, kind: 'lua' },
  'lua-non': { name: 'Lúa non', price: 5, kind: 'lua' },
  'dau-xanh': { name: 'Đậu xanh', price: 5, kind: 'phu' },
  'thoc-te': { name: 'Thóc tẻ khô', price: 3.2, kind: 'lua' },
  'thoc-nep': { name: 'Thóc nếp khô', price: 5, kind: 'lua' },
  'thoc-thom': { name: 'Thóc thơm khô', price: 8.5, kind: 'lua' },
  'thoc-st': { name: 'Thóc ST25 khô', price: 15, kind: 'lua' },
  'gao-te': { name: 'Gạo tẻ', price: 9, kind: 'gao' },
  'gao-nep': { name: 'Gạo nếp', price: 14, kind: 'gao' },
  'gao-thom': { name: 'Gạo thơm', price: 24, kind: 'gao' },
  'gao-st': { name: 'Gạo ST25', price: 42, kind: 'gao' },
  tam: { name: 'Tấm', price: 5, kind: 'gao' },
  cam: { name: 'Cám', price: 2, kind: 'phu' },
  trau: { name: 'Trấu', price: 0.5, kind: 'phu' },
  rom: { name: 'Rơm', price: 0.5, kind: 'phu' },
  trung: { name: 'Trứng vịt', price: 7, kind: 'phu' },
  nam: { name: 'Nấm rơm', price: 13, kind: 'phu' },
  bot: { name: 'Bột gạo', price: 13, kind: 'gao' },
  xoi: { name: 'Xôi đậu', price: 30, kind: 'mon' },
  'com-tam': { name: 'Cơm tấm', price: 24, kind: 'mon' },
  chao: { name: 'Cháo nấm', price: 42, kind: 'mon' },
  'banh-trang': { name: 'Bánh tráng', price: 21, kind: 'mon' },
  bun: { name: 'Bún', price: 30, kind: 'mon' },
  'banh-chung': { name: 'Bánh chưng', price: 74, kind: 'mon' },
  com: { name: 'Cốm', price: 26, kind: 'mon' },
  ruou: { name: 'Rượu nếp', price: 96, kind: 'mon' },
  pho: { name: 'Bánh phở', price: 48, kind: 'mon' },
  'banh-cuon': { name: 'Bánh cuốn', price: 58, kind: 'mon' },
  'qua-tet': { name: 'Giỏ quà quê', price: 620, kind: 'mon' },
} as const satisfies Record<string, { name: string; price: number; kind: string }>;
export type Item = keyof typeof ITEMS;
export const ITEM_IDS = Object.keys(ITEMS) as [Item, ...Item[]];

export const SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'] as const;

export interface Crop {
  name: string;
  item: Item;
  /** Seconds from sowing to ripe on wet soil in fair weather. */
  grow: number;
  yield: number;
  /** What sowing one plot costs. */
  seed: number;
  level: number;
  straw: number;
  /** Speed of growth in Xuân, Hạ, Thu, Đông. */
  seasons: readonly [number, number, number, number];
}
export const CROPS = {
  te: {
    name: 'Lúa tẻ',
    item: 'lua-te',
    grow: 32,
    yield: 10,
    seed: 0,
    level: 1,
    straw: 3,
    seasons: [1, 1.15, 1, 0.6],
  },
  dau: {
    name: 'Đậu xanh',
    item: 'dau-xanh',
    grow: 28,
    yield: 6,
    seed: 3,
    level: 3,
    straw: 0,
    seasons: [1.1, 1, 0.9, 1],
  },
  nep: {
    name: 'Lúa nếp',
    item: 'lua-nep',
    grow: 46,
    yield: 10,
    seed: 5,
    level: 3,
    straw: 3,
    seasons: [1, 1, 1.25, 0.6],
  },
  thom: {
    name: 'Lúa thơm',
    item: 'lua-thom',
    grow: 60,
    yield: 10,
    seed: 14,
    level: 6,
    straw: 3,
    seasons: [1.3, 0.9, 1, 0.5],
  },
  com: {
    name: 'Nếp non',
    item: 'lua-non',
    grow: 34,
    yield: 9,
    seed: 12,
    level: 9,
    straw: 1,
    seasons: [0.7, 0.8, 1.6, 0.5],
  },
  st: {
    name: 'Lúa ST25',
    item: 'lua-st',
    grow: 90,
    yield: 11,
    seed: 45,
    level: 12,
    straw: 3,
    seasons: [1.15, 0.85, 1.15, 0.5],
  },
} as const satisfies Record<string, Crop>;
export type CropId = keyof typeof CROPS;
export const CROP_IDS = Object.keys(CROPS) as [CropId, ...CropId[]];

export type Bag = Partial<Record<Item, number>>;

export interface Recipe {
  name: string;
  station: StationId;
  takes: Bag;
  makes: Bag;
  /** Seconds one worker of a new workshop needs for a batch. */
  time: number;
  /** Money for what the farm does not grow. */
  cost: number;
  level: number;
}

export interface Station {
  name: string;
  /** What it is called as it grows: levels 1, 4 and 8. */
  tiers: readonly [string, string, string];
  cost: number;
  level: number;
  /** Runs by itself, with no worker. */
  alone: boolean;
}
export const STATIONS = {
  'san-phoi': {
    name: 'Sân phơi',
    tiers: ['Sân đất', 'Sân gạch', 'Sân mái che'],
    cost: 25,
    level: 1,
    alone: true,
  },
  'nha-xay': {
    name: 'Nhà xay',
    tiers: ['Cối giã gạo', 'Cối xay', 'Máy xát'],
    cost: 110,
    level: 2,
    alone: false,
  },
  bep: { name: 'Bếp', tiers: ['Bếp củi', 'Bếp lò', 'Bếp lớn'], cost: 700, level: 4, alone: false },
  'chuong-vit': {
    name: 'Chuồng vịt',
    tiers: ['Chuồng tre', 'Chuồng ngói', 'Trại vịt'],
    cost: 1500,
    level: 5,
    alone: true,
  },
  'nha-nam': {
    name: 'Nhà nấm',
    tiers: ['Lán rơm', 'Nhà nấm', 'Trại nấm'],
    cost: 3200,
    level: 6,
    alone: true,
  },
  'coi-bot': {
    name: 'Cối bột',
    tiers: ['Cối đá', 'Cối nước', 'Máy nghiền'],
    cost: 7500,
    level: 7,
    alone: false,
  },
  'lo-banh': {
    name: 'Lò bánh',
    tiers: ['Nồi tráng', 'Lò tráng', 'Xưởng bánh'],
    cost: 9000,
    level: 7,
    alone: false,
  },
  'lo-ruou': {
    name: 'Lò rượu',
    tiers: ['Nồi đồng', 'Lò chưng', 'Hầm rượu'],
    cost: 45000,
    level: 10,
    alone: false,
  },
} as const satisfies Record<string, Station>;
export type StationId = keyof typeof STATIONS;
export const STATION_IDS = Object.keys(STATIONS) as [StationId, ...StationId[]];

export const RECIPES = {
  'phoi-te': {
    name: 'Phơi lúa tẻ',
    station: 'san-phoi',
    takes: { 'lua-te': 5 },
    makes: { 'thoc-te': 5 },
    time: 8,
    cost: 0,
    level: 1,
  },
  'phoi-nep': {
    name: 'Phơi lúa nếp',
    station: 'san-phoi',
    takes: { 'lua-nep': 5 },
    makes: { 'thoc-nep': 5 },
    time: 8,
    cost: 0,
    level: 3,
  },
  'phoi-thom': {
    name: 'Phơi lúa thơm',
    station: 'san-phoi',
    takes: { 'lua-thom': 5 },
    makes: { 'thoc-thom': 5 },
    time: 8,
    cost: 0,
    level: 6,
  },
  'phoi-st': {
    name: 'Phơi lúa ST25',
    station: 'san-phoi',
    takes: { 'lua-st': 5 },
    makes: { 'thoc-st': 5 },
    time: 8,
    cost: 0,
    level: 12,
  },
  'xay-te': {
    name: 'Xay gạo tẻ',
    station: 'nha-xay',
    takes: { 'thoc-te': 10 },
    makes: { 'gao-te': 6, tam: 1, cam: 1, trau: 2 },
    time: 9,
    cost: 0,
    level: 2,
  },
  'xay-tam': {
    name: 'Xay lấy tấm',
    station: 'nha-xay',
    takes: { 'thoc-te': 10 },
    makes: { 'gao-te': 2, tam: 6, cam: 1, trau: 2 },
    time: 8,
    cost: 0,
    level: 4,
  },
  'xay-nep': {
    name: 'Xay gạo nếp',
    station: 'nha-xay',
    takes: { 'thoc-nep': 10 },
    makes: { 'gao-nep': 6, tam: 1, cam: 1, trau: 2 },
    time: 10,
    cost: 0,
    level: 3,
  },
  'xay-thom': {
    name: 'Xay gạo thơm',
    station: 'nha-xay',
    takes: { 'thoc-thom': 10 },
    makes: { 'gao-thom': 6, tam: 1, cam: 1, trau: 2 },
    time: 11,
    cost: 0,
    level: 6,
  },
  'xay-st': {
    name: 'Xay gạo ST25',
    station: 'nha-xay',
    takes: { 'thoc-st': 10 },
    makes: { 'gao-st': 6, tam: 1, cam: 1, trau: 2 },
    time: 13,
    cost: 0,
    level: 12,
  },
  xoi: {
    name: 'Nấu xôi đậu',
    station: 'bep',
    takes: { 'gao-nep': 3, 'dau-xanh': 1 },
    makes: { xoi: 3 },
    time: 10,
    cost: 2,
    level: 4,
  },
  'com-tam': {
    name: 'Nấu cơm tấm',
    station: 'bep',
    takes: { tam: 4, trung: 1 },
    makes: { 'com-tam': 3 },
    time: 9,
    cost: 4,
    level: 5,
  },
  chao: {
    name: 'Nấu cháo nấm',
    station: 'bep',
    takes: { 'gao-te': 3, nam: 2 },
    makes: { chao: 3 },
    time: 11,
    cost: 5,
    level: 6,
  },
  'banh-chung': {
    name: 'Gói bánh chưng',
    station: 'bep',
    takes: { 'gao-nep': 5, 'dau-xanh': 3 },
    makes: { 'banh-chung': 3 },
    time: 20,
    cost: 18,
    level: 8,
  },
  com: {
    name: 'Giã cốm',
    station: 'bep',
    takes: { 'lua-non': 5 },
    makes: { com: 4 },
    time: 10,
    cost: 2,
    level: 9,
  },
  trung: {
    name: 'Nuôi vịt đẻ',
    station: 'chuong-vit',
    takes: { cam: 2 },
    makes: { trung: 3 },
    time: 12,
    cost: 1,
    level: 5,
  },
  nam: {
    name: 'Trồng nấm rơm',
    station: 'nha-nam',
    takes: { rom: 6 },
    makes: { nam: 3 },
    time: 16,
    cost: 2,
    level: 6,
  },
  bot: {
    name: 'Xay bột',
    station: 'coi-bot',
    takes: { 'gao-te': 5 },
    makes: { bot: 5 },
    time: 8,
    cost: 0,
    level: 7,
  },
  'bot-tam': {
    name: 'Xay bột tấm',
    station: 'coi-bot',
    takes: { tam: 6 },
    makes: { bot: 4 },
    time: 8,
    cost: 0,
    level: 7,
  },
  'banh-trang': {
    name: 'Tráng bánh tráng',
    station: 'lo-banh',
    takes: { bot: 4 },
    makes: { 'banh-trang': 4 },
    time: 11,
    cost: 3,
    level: 7,
  },
  bun: {
    name: 'Ép bún',
    station: 'lo-banh',
    takes: { bot: 5 },
    makes: { bun: 4 },
    time: 12,
    cost: 4,
    level: 8,
  },
  pho: {
    name: 'Tráng bánh phở',
    station: 'lo-banh',
    takes: { bot: 3, 'gao-thom': 2 },
    makes: { pho: 4 },
    time: 14,
    cost: 6,
    level: 11,
  },
  'banh-cuon': {
    name: 'Tráng bánh cuốn',
    station: 'lo-banh',
    takes: { bot: 4, nam: 2 },
    makes: { 'banh-cuon': 4 },
    time: 15,
    cost: 8,
    level: 13,
  },
  ruou: {
    name: 'Nấu rượu nếp',
    station: 'lo-ruou',
    takes: { 'gao-nep': 8 },
    makes: { ruou: 3 },
    time: 26,
    cost: 10,
    level: 10,
  },
  'qua-tet': {
    name: 'Gói giỏ quà quê',
    station: 'lo-ruou',
    takes: { 'gao-st': 5, ruou: 1, 'banh-chung': 1 },
    makes: { 'qua-tet': 1 },
    time: 22,
    cost: 60,
    level: 14,
  },
} as const satisfies Record<string, Recipe>;
export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as [RecipeId, ...RecipeId[]];

export interface Upgrade {
  name: string;
  /** What one level does, for the player. */
  text: string;
  max: number;
  cost: number;
  /** How many times dearer each next level is. */
  rise: number;
}
export const UPGRADES = {
  liem: {
    name: 'Liềm sắc, cuốc tốt',
    text: 'Mỗi lần chạm làm được thêm 50% việc',
    max: 6,
    cost: 18,
    rise: 3.2,
  },
  giong: {
    name: 'Chọn giống',
    text: 'Thu hoạch thêm 10%',
    max: 10,
    cost: 45,
    rise: 2.4,
  },
  trau: {
    name: 'Trâu và máy cày',
    text: 'Cày nhanh gấp đôi',
    max: 3,
    cost: 90,
    rise: 9,
  },
  bom: {
    name: 'Mương và máy bơm',
    text: 'Ruộng giữ nước lâu thêm 40%, tưới nhanh gấp đôi',
    max: 4,
    cost: 130,
    rise: 6,
  },
  phan: {
    name: 'Ủ phân rơm',
    text: 'Mỗi lần bón thêm 12% màu mỡ',
    max: 3,
    cost: 260,
    rise: 5,
  },
  cay: {
    name: 'Máy cấy',
    text: 'Gieo cấy nhanh gấp đôi',
    max: 3,
    cost: 900,
    rise: 8,
  },
  gat: {
    name: 'Máy gặt',
    text: 'Gặt nhanh gấp đôi',
    max: 3,
    cost: 1300,
    rise: 8,
  },
  de: {
    name: 'Đê bao',
    text: 'Bão làm hại ít đi một nửa',
    max: 2,
    cost: 1800,
    rise: 7,
  },
  ret: {
    name: 'Giống chịu rét',
    text: 'Mùa đông lúa lớn nhanh thêm 40%',
    max: 2,
    cost: 2600,
    rise: 7,
  },
  kho: {
    name: 'Kho thóc',
    text: 'Chứa thêm 50% mỗi loại',
    max: 12,
    cost: 35,
    rise: 2.7,
  },
  tay: {
    name: 'Tay nghề',
    text: 'Thợ làm nhanh thêm 15%',
    max: 8,
    cost: 240,
    rise: 3,
  },
  say: {
    name: 'Lò sấy trấu',
    text: 'Trời mưa vẫn làm khô được thóc, mỗi mẻ đốt 1 trấu',
    max: 1,
    cost: 600,
    rise: 1,
  },
  kheo: {
    name: 'Khéo tay',
    text: 'Thêm 6% khả năng một mẻ ra gấp đôi',
    max: 5,
    cost: 1600,
    rise: 4,
  },
  'bep-trau': {
    name: 'Bếp trấu',
    text: 'Bếp, lò bánh và lò rượu nhanh thêm 35% khi có trấu, mỗi mẻ đốt 1 trấu',
    max: 1,
    cost: 5200,
    rise: 1,
  },
  so: {
    name: 'Sổ đơn hàng',
    text: 'Nhận thêm một đơn cùng lúc',
    max: 3,
    cost: 80,
    rise: 14,
  },
  'dai-bao': {
    name: 'Đài dự báo',
    text: 'Biết trước thời tiết thêm một ngày',
    max: 2,
    cost: 70,
    rise: 5,
  },
  bien: {
    name: 'Biển hiệu',
    text: 'Bán được giá hơn 6%',
    max: 10,
    cost: 150,
    rise: 2.8,
  },
  sap: {
    name: 'Sạp chợ',
    text: 'Bán được nhiều hơn 40% trước khi rớt giá',
    max: 6,
    cost: 320,
    rise: 3.4,
  },
  'co-hang': {
    name: 'Cô bán hàng',
    text: 'Tự bán phần dư ở chợ',
    max: 1,
    cost: 850,
    rise: 1,
  },
  xe: {
    name: 'Ghe chở hàng',
    text: 'Khách chờ lâu thêm 25%',
    max: 3,
    cost: 1400,
    rise: 5,
  },
  'giao-hang': {
    name: 'Người giao hàng',
    text: 'Đủ hàng là tự giao',
    max: 1,
    cost: 26000,
    rise: 1,
  },
  drone: {
    name: 'Drone',
    text: 'Thêm một chiếc bay ra ruộng, tự tưới thửa khô',
    max: 4,
    cost: 2400,
    rise: 7,
  },
  'drone-canh': {
    name: 'Cánh quạt khoẻ',
    text: 'Mỗi drone chạm thêm 0,5 lần mỗi giây',
    max: 8,
    cost: 1800,
    rise: 2.6,
  },
  'drone-sau': {
    name: 'Bình phun sâu',
    text: 'Drone tự trừ sâu',
    max: 1,
    cost: 1500,
    rise: 1,
  },
  'drone-gieo': {
    name: 'Khay rải giống',
    text: 'Drone tự gieo giống đã chọn',
    max: 1,
    cost: 5200,
    rise: 1,
  },
  'drone-gat': {
    name: 'Lưỡi gặt',
    text: 'Drone tự gặt lúa chín',
    max: 1,
    cost: 12000,
    rise: 1,
  },
  'drone-cay': {
    name: 'Lưỡi cày',
    text: 'Drone tự cày thửa mới gặt',
    max: 1,
    cost: 24000,
    rise: 1,
  },
  'drone-cham': {
    name: 'Chăm không nghỉ',
    text: 'Hết việc thì drone chạm liên tục cho lúa mau lớn',
    max: 3,
    cost: 60000,
    rise: 4,
  },
} as const satisfies Record<string, Upgrade>;
export type UpgradeId = keyof typeof UPGRADES;
export const UPGRADE_IDS = Object.keys(UPGRADES) as [UpgradeId, ...UpgradeId[]];

export interface Perk {
  name: string;
  text: string;
  max: number;
  cost: number;
}
/** Bought with golden grains, and kept by every generation after. */
export const PERKS = {
  dat: { name: 'Đất lành', text: 'Thu hoạch thêm 20%', max: 10, cost: 1 },
  nghe: { name: 'Nghề gia truyền', text: 'Mọi việc nhanh thêm 15%', max: 10, cost: 1 },
  thom: { name: 'Tiếng thơm', text: 'Bán được giá hơn 15%', max: 10, cost: 1 },
  khach: { name: 'Khách quen đời trước', text: 'Danh tiếng thêm 15%', max: 6, cost: 2 },
  ruong: { name: 'Ruộng hương hoả', text: 'Bắt đầu với thêm hai thửa', max: 4, cost: 2 },
  con: { name: 'Nhà đông con', text: 'Bắt đầu với thêm một người làm', max: 4, cost: 2 },
  von: { name: 'Của để dành', text: 'Bắt đầu với vốn gấp năm', max: 4, cost: 1 },
  nha: { name: 'Có người trông nhà', text: 'Lúc bạn vắng, nhà kiếm thêm 15%', max: 4, cost: 1 },
} as const satisfies Record<string, Perk>;
export type PerkId = keyof typeof PERKS;
export const PERK_IDS = Object.keys(PERKS) as [PerkId, ...PerkId[]];

/** The boughs of the tree of trades; `goc` are its roots, which are bought with golden grains. */
export type Bough = 'ruong' | 'xuong' | 'ban' | 'drone' | 'goc';
/** All that can be bought for good: upgrades, workshops, land (`thua`), crew (`nguoi`) and perks. */
export type NodeId = UpgradeId | StationId | PerkId | 'thua' | 'nguoi';
export interface TreeNode {
  bough: Bough;
  /** The node it grows from, and the rank that one must have; none grows from the trunk. */
  needs: readonly [NodeId, number] | null;
  /** The family's level it waits for; a workshop's is in `STATIONS`. */
  level?: number;
}
/** A node once bought stays open whatever it needs: farms older than the tree keep what they own. */
export const TREE: Record<NodeId, TreeNode> = {
  liem: { bough: 'ruong', needs: null },
  thua: { bough: 'ruong', needs: null },
  nguoi: { bough: 'ruong', needs: ['thua', 1] },
  tay: { bough: 'ruong', needs: ['nguoi', 2] },
  giong: { bough: 'ruong', needs: ['liem', 1] },
  phan: { bough: 'ruong', needs: ['giong', 2] },
  ret: { bough: 'ruong', needs: ['phan', 1] },
  trau: { bough: 'ruong', needs: ['liem', 1] },
  cay: { bough: 'ruong', needs: ['trau', 1] },
  gat: { bough: 'ruong', needs: ['cay', 1] },
  bom: { bough: 'ruong', needs: ['liem', 1] },
  de: { bough: 'ruong', needs: ['bom', 1] },
  'san-phoi': { bough: 'xuong', needs: null },
  kho: { bough: 'xuong', needs: ['san-phoi', 1] },
  'nha-xay': { bough: 'xuong', needs: ['san-phoi', 1] },
  say: { bough: 'xuong', needs: ['nha-xay', 1] },
  bep: { bough: 'xuong', needs: ['nha-xay', 1] },
  kheo: { bough: 'xuong', needs: ['bep', 1] },
  'bep-trau': { bough: 'xuong', needs: ['bep', 2] },
  'lo-ruou': { bough: 'xuong', needs: ['bep', 2] },
  'chuong-vit': { bough: 'xuong', needs: ['nha-xay', 1] },
  'nha-nam': { bough: 'xuong', needs: ['chuong-vit', 1] },
  'coi-bot': { bough: 'xuong', needs: ['nha-xay', 2] },
  'lo-banh': { bough: 'xuong', needs: ['coi-bot', 1] },
  so: { bough: 'ban', needs: null },
  'dai-bao': { bough: 'ban', needs: ['so', 1] },
  bien: { bough: 'ban', needs: ['so', 1] },
  sap: { bough: 'ban', needs: ['bien', 1] },
  'co-hang': { bough: 'ban', needs: ['sap', 1] },
  xe: { bough: 'ban', needs: ['so', 1] },
  'giao-hang': { bough: 'ban', needs: ['xe', 1] },
  drone: { bough: 'drone', needs: null, level: 7 },
  'drone-canh': { bough: 'drone', needs: ['drone', 1] },
  'drone-sau': { bough: 'drone', needs: ['drone', 1] },
  'drone-gieo': { bough: 'drone', needs: ['drone-sau', 1] },
  'drone-gat': { bough: 'drone', needs: ['drone-gieo', 1] },
  'drone-cay': { bough: 'drone', needs: ['drone-gat', 1] },
  'drone-cham': { bough: 'drone', needs: ['drone-cay', 1] },
  dat: { bough: 'goc', needs: null },
  ruong: { bough: 'goc', needs: ['dat', 1] },
  nghe: { bough: 'goc', needs: null },
  con: { bough: 'goc', needs: ['nghe', 1] },
  thom: { bough: 'goc', needs: null },
  khach: { bough: 'goc', needs: ['thom', 1] },
  von: { bough: 'goc', needs: null },
  nha: { bough: 'goc', needs: ['von', 1] },
};
export const NODE_IDS = Object.keys(TREE) as [NodeId, ...NodeId[]];

export interface Customer {
  name: string;
  level: number;
  wants: readonly Item[];
  /** What this customer pays over the market. */
  pays: number;
  /** How long this customer waits, against the others. */
  waits: number;
}
export const CUSTOMERS = {
  'lai-lua': {
    name: 'Chú Tư lái lúa',
    level: 1,
    wants: ['lua-te', 'thoc-te', 'lua-nep', 'thoc-nep', 'lua-thom', 'thoc-thom'],
    pays: 1.35,
    waits: 1.2,
  },
  'tiem-gao': {
    name: 'Tiệm gạo cô Sáu',
    level: 2,
    wants: ['gao-te', 'gao-nep', 'tam', 'gao-thom'],
    pays: 1.4,
    waits: 1.1,
  },
  'ba-xoi': {
    name: 'Bà Hai bán xôi',
    level: 3,
    wants: ['gao-nep', 'dau-xanh', 'xoi', 'com'],
    pays: 1.5,
    waits: 0.9,
  },
  'truong-hoc': {
    name: 'Trường làng',
    level: 4,
    wants: ['xoi', 'com-tam', 'chao', 'gao-te', 'bun'],
    pays: 1.35,
    waits: 1.4,
  },
  'quan-com': {
    name: 'Quán cơm tấm Ba Ghiền',
    level: 5,
    wants: ['com-tam', 'trung', 'tam', 'chao'],
    pays: 1.55,
    waits: 0.8,
  },
  'quan-bun': {
    name: 'Quán bún chị Lành',
    level: 8,
    wants: ['bun', 'banh-trang', 'nam', 'pho', 'banh-cuon'],
    pays: 1.55,
    waits: 0.85,
  },
  'nha-hang': {
    name: 'Nhà hàng Sen Vàng',
    level: 9,
    wants: ['gao-thom', 'com', 'ruou', 'pho', 'banh-cuon', 'gao-st'],
    pays: 1.7,
    waits: 1,
  },
  'xuat-khau': {
    name: 'Công ty xuất khẩu',
    level: 12,
    wants: ['gao-st', 'gao-thom', 'banh-trang', 'bun', 'qua-tet'],
    pays: 1.6,
    waits: 1.6,
  },
} as const satisfies Record<string, Customer>;
export type CustomerId = keyof typeof CUSTOMERS;
export const CUSTOMER_IDS = Object.keys(CUSTOMERS) as [CustomerId, ...CustomerId[]];

/** Each season's feast: one large order that waits the season out. */
export const FEASTS: readonly { name: string; wants: readonly Item[] }[] = [
  { name: 'Tết làng', wants: ['banh-chung', 'xoi', 'gao-nep', 'qua-tet', 'ruou'] },
  { name: 'Tết Đoan Ngọ', wants: ['ruou', 'gao-nep', 'xoi', 'banh-trang'] },
  { name: 'Trung thu', wants: ['com', 'xoi', 'dau-xanh', 'chao'] },
  { name: 'Lễ cơm mới', wants: ['gao-te', 'gao-thom', 'com-tam', 'bun', 'gao-st'] },
];

/** Goods people want more of in a season: 40% dearer at the market. */
export const IN_SEASON: readonly (readonly Item[])[] = [
  ['banh-chung', 'xoi', 'qua-tet'],
  ['bun', 'ruou', 'gao-te'],
  ['com', 'gao-thom', 'banh-trang'],
  ['chao', 'com-tam', 'pho'],
];

export type Weather = 'nang' | 'may' | 'mua' | 'bao' | 'han' | 'ret';
export const WEATHER: Record<
  Weather,
  {
    name: string /** Speed of growth. */;
    grow: number /** Speed of drying in the yard. */;
    dry: number /** Water a plot loses a second, or gains. */;
    water: number;
  }
> = {
  nang: { name: 'Nắng đẹp', grow: 1.1, dry: 1.4, water: -1.6 },
  may: { name: 'Trời râm', grow: 1, dry: 0.8, water: -1.1 },
  mua: { name: 'Mưa', grow: 1, dry: 0, water: 6 },
  bao: { name: 'Bão', grow: 0.7, dry: 0, water: 12 },
  han: { name: 'Nắng hạn', grow: 0.95, dry: 1.9, water: -3.4 },
  ret: { name: 'Rét đậm', grow: 0.7, dry: 0.7, water: -0.7 },
};
/** Chances of each day's weather, by season. */
export const CLIMATE: readonly (readonly [Weather, number][])[] = [
  [
    ['nang', 5],
    ['may', 4],
    ['mua', 3],
  ],
  [
    ['nang', 4],
    ['han', 3],
    ['mua', 4],
    ['bao', 1],
  ],
  [
    ['nang', 4],
    ['may', 3],
    ['mua', 3],
    ['bao', 1.5],
  ],
  [
    ['may', 5],
    ['nang', 3],
    ['ret', 4],
  ],
];

export interface Goal {
  text: string;
  /** The counter it watches and how far that must go. */
  count: string;
  need: number;
  cash: number;
}
/** One after another: the first ones teach the game, the later ones point at what is next. */
export const GOALS: readonly Goal[] = [
  { text: 'Cày một thửa ruộng', count: 'cay', need: 1, cash: 3 },
  { text: 'Gieo ba thửa', count: 'gieo', need: 3, cash: 5 },
  { text: 'Tưới một thửa bị khô', count: 'tuoi', need: 1, cash: 5 },
  { text: 'Gặt được 20 lúa', count: 'gat', need: 20, cash: 8 },
  { text: 'Bán 10 món ở chợ', count: 'ban', need: 10, cash: 10 },
  { text: 'Mở một nhánh trên cây nghề', count: 'nhanh', need: 1, cash: 10 },
  { text: 'Dựng sân phơi', count: 'xay:san-phoi', need: 1, cash: 12 },
  { text: 'Giao đơn hàng đầu tiên', count: 'giao', need: 1, cash: 15 },
  { text: 'Phơi được 30 thóc khô', count: 'ra:thoc-te', need: 30, cash: 20 },
  { text: 'Mua thêm một thửa ruộng', count: 'thua', need: 1, cash: 25 },
  { text: 'Dựng nhà xay', count: 'xay:nha-xay', need: 1, cash: 40 },
  { text: 'Xay 20 gạo tẻ', count: 'ra:gao-te', need: 20, cash: 50 },
  { text: 'Thuê người làm đầu tiên', count: 'thue', need: 1, cash: 60 },
  { text: 'Bón ruộng bằng rơm ba lần', count: 'bon', need: 3, cash: 60 },
  { text: 'Thu hoạch 12 đậu xanh', count: 'thu:dau-xanh', need: 12, cash: 90 },
  { text: 'Giao 10 đơn hàng', count: 'giao', need: 10, cash: 150 },
  { text: 'Xay 30 gạo nếp', count: 'ra:gao-nep', need: 30, cash: 200 },
  { text: 'Dựng bếp', count: 'xay:bep', need: 1, cash: 250 },
  { text: 'Nấu 15 xôi đậu', count: 'ra:xoi', need: 15, cash: 350 },
  { text: 'Dựng chuồng vịt', count: 'xay:chuong-vit', need: 1, cash: 500 },
  { text: 'Nấu 30 cơm tấm', count: 'ra:com-tam', need: 30, cash: 900 },
  { text: 'Giao một đơn lễ hội', count: 'le', need: 1, cash: 1500 },
  { text: 'Trồng 40 nấm rơm', count: 'ra:nam', need: 40, cash: 1800 },
  { text: 'Tráng 40 bánh tráng', count: 'ra:banh-trang', need: 40, cash: 4000 },
  { text: 'Giao 60 đơn hàng', count: 'giao', need: 60, cash: 6000 },
  { text: 'Gói 30 bánh chưng', count: 'ra:banh-chung', need: 30, cash: 9000 },
  { text: 'Giã 40 cốm', count: 'ra:com', need: 40, cash: 12000 },
  { text: 'Nấu 20 rượu nếp', count: 'ra:ruou', need: 20, cash: 30000 },
  { text: 'Tráng 60 bánh phở', count: 'ra:pho', need: 60, cash: 45000 },
  { text: 'Xay 60 gạo ST25', count: 'ra:gao-st', need: 60, cash: 90000 },
  { text: 'Gói 10 giỏ quà quê', count: 'ra:qua-tet', need: 10, cash: 200000 },
  { text: 'Truyền ruộng cho đời sau', count: 'doi', need: 1, cash: 50 },
  { text: 'Giao 200 đơn hàng', count: 'giao', need: 200, cash: 1000 },
  { text: 'Giao 10 đơn lễ hội', count: 'le', need: 10, cash: 5000 },
  { text: 'Gặt được 10.000 lúa', count: 'gat', need: 10_000, cash: 50000 },
  { text: 'Gói 50 giỏ quà quê', count: 'ra:qua-tet', need: 50, cash: 300000 },
  { text: 'Truyền ruộng tới đời thứ năm', count: 'doi', need: 4, cash: 5000 },
];
