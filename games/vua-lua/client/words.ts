/** What the game says about its own rules, worked out from the tables. */
import {
  CROP_IDS,
  CROPS,
  CUSTOMER_IDS,
  CUSTOMERS,
  ITEMS,
  type NodeId,
  PERKS,
  type PerkId,
  RECIPE_IDS,
  RECIPES,
  STATION_IDS,
  STATIONS,
  TREE,
  UPGRADES,
  type UpgradeId,
} from '../server/game/content.js';
import { droneTaps } from '../server/game/farm.js';
import { grow } from '../server/game/house.js';
import type { State } from '../server/game/model.js';
import { isPerk, isStation, type Lack } from '../server/game/tree.js';
import { AWAY, FIELD, HEIR, ORDERS, STORE, WORKS } from '../server/game/tuning.js';
import { mainOf, recipesOf, sizeOf } from '../server/game/works.js';
import { money, number } from './format.js';
import { CROP_ICON, type IconId } from './icons.js';

export interface News {
  icon: IconId;
  text: string;
}

/** What a level opens. All else grows on the tree. */
export function opensAt(level: number): News[] {
  const news: News[] = [];
  for (const id of CROP_IDS)
    if (CROPS[id].level === level)
      news.push({ icon: CROP_ICON[id], text: `Giống ${CROPS[id].name.toLowerCase()}` });
  for (const id of STATION_IDS)
    if (STATIONS[id].level === level) news.push({ icon: `xuong:${id}`, text: STATIONS[id].name });
  for (const id of RECIPE_IDS) {
    const recipe = RECIPES[id];
    if (
      recipe.level === level &&
      (recipe.station === 'bep' || recipe.station === 'lo-banh' || id === 'qua-tet')
    )
      news.push({ icon: mainOf(id), text: recipe.name });
  }
  for (const id of CUSTOMER_IDS)
    if (CUSTOMERS[id].level === level) news.push({ icon: `khach:${id}`, text: CUSTOMERS[id].name });
  if (level === TREE.drone.level)
    news.push({ icon: 'do:drone', text: 'Nhánh drone trên cây nghề' });
  if (level === ORDERS.feastLevel) news.push({ icon: 'le:0', text: 'Đơn lễ hội mỗi đầu mùa' });
  if (level === HEIR.level) news.push({ icon: 'ui:vang', text: 'Truyền ruộng cho đời sau' });
  return news;
}

const PERK_ICON: Record<PerkId, IconId> = {
  dat: 'ui:dat',
  ruong: 'ui:ruong',
  nghe: 'do:tay',
  con: 'ui:nguoi',
  thom: 'do:bien',
  khach: 'ui:tieng',
  von: 'ui:tien',
  nha: 'ui:nha',
};

export const nodeName = (id: NodeId): string => {
  if (id === 'thua') return 'Mở ruộng';
  if (id === 'nguoi') return 'Người làm';
  if (isStation(id)) return STATIONS[id].name;
  return isPerk(id) ? PERKS[id].name : UPGRADES[id as UpgradeId].name;
};
export const nodeIcon = (id: NodeId): IconId => {
  if (id === 'thua') return 'ui:dat';
  if (id === 'nguoi') return 'ui:nguoi';
  if (isStation(id)) return `xuong:${id}`;
  return isPerk(id) ? PERK_ICON[id] : `do:${id as UpgradeId}`;
};

const percent = (share: number) => `${Math.round(share * 100)}%`;
const times = (x: number) =>
  x < 10 ? x.toFixed(1).replace(/\.0$/, '').replace('.', ',') : number(x);

/** What an upgrade gives in all at a rank. */
const GIVES: Record<UpgradeId, (n: number) => string> = {
  liem: (n) => `Mỗi lần chạm làm ${percent(1 + 0.5 * n)} việc`,
  giong: (n) => `Thu hoạch thêm ${percent(0.1 * n)}`,
  trau: (n) => `Cày nhanh gấp ${2 ** n}`,
  bom: (n) => `Giữ nước lâu gấp ${times(1.4 ** n)}, tưới nhanh gấp ${2 ** n}`,
  phan: (n) => `Mỗi lần bón thêm ${FIELD.feed + 12 * n}% màu mỡ`,
  cay: (n) => `Gieo cấy nhanh gấp ${2 ** n}`,
  gat: (n) => `Gặt nhanh gấp ${2 ** n}`,
  de: (n) => `Bão chỉ còn hại ${percent(FIELD.storm / 2 ** n)} lúa`,
  ret: (n) => `Mùa đông lúa lớn nhanh thêm ${percent(0.4 * n)}`,
  kho: (n) => `Chứa ${number(Math.round(grow(STORE.cap, STORE.more, n) / 5) * 5)} mỗi loại`,
  tay: (n) => `Thợ làm nhanh thêm ${percent(0.15 * n)}`,
  say: () => 'Trời mưa vẫn phơi được, mỗi mẻ đốt 1 trấu',
  kheo: (n) => `${percent(0.06 * n)} số mẻ ra gấp đôi`,
  'bep-trau': () => 'Bếp, lò bánh, lò rượu nhanh thêm 35%, mỗi mẻ đốt 1 trấu',
  so: (n) => `Nhận ${ORDERS.slots + n} đơn cùng lúc`,
  'dai-bao': (n) => `Biết trước ${n + 1} ngày`,
  bien: (n) => `Bán được giá hơn ${percent(0.06 * n)}`,
  sap: (n) => `Bán gấp ${times(1.4 ** n)} mới rớt giá`,
  'co-hang': () => 'Tự bán phần dư ở chợ',
  xe: (n) => `Khách chờ lâu thêm ${percent(0.25 * n)}`,
  'giao-hang': () => 'Đủ hàng là tự giao',
  drone: (n) => `${n} drone, tự tưới thửa khô`,
  'drone-canh': (n) => `Mỗi drone chạm ${times(droneTaps(n))} lần mỗi giây`,
  'drone-sau': () => 'Drone tự trừ sâu',
  'drone-gieo': () => 'Drone tự gieo giống đã chọn',
  'drone-gat': () => 'Drone tự gặt lúa chín',
  'drone-cay': () => 'Drone tự cày thửa mới gặt',
  'drone-cham': (n) => `Hết việc thì chạm lúa, mỗi lần chín sớm ${times(FIELD.tend * n)} giây`,
};
const PERK_GIVES: Record<PerkId, (n: number) => string> = {
  dat: (n) => `Thu hoạch thêm ${percent(0.2 * n)}`,
  nghe: (n) => `Mọi việc nhanh thêm ${percent(0.15 * n)}`,
  thom: (n) => `Bán được giá hơn ${percent(0.15 * n)}`,
  khach: (n) => `Danh tiếng thêm ${percent(0.15 * n)}`,
  ruong: (n) => `Bắt đầu với ${FIELD.start + 2 * n} thửa`,
  con: (n) => `Bắt đầu với ${n} người làm`,
  von: (n) => `Bắt đầu với ${money(grow(12, 5, n))}`,
  nha: (n) => `Lúc vắng, nhà kiếm ${percent(AWAY.share + AWAY.more * n)}`,
};

/** What a node gives at a rank, or '' for one that is not owned yet. */
export function nodeGives(state: State, id: NodeId, rank: number): string {
  if (id === 'thua') return `${FIELD.start + rank} thửa ruộng`;
  if (rank <= 0) return '';
  if (id === 'nguoi') return `${rank} người làm`;
  if (isPerk(id)) return PERK_GIVES[id](rank);
  if (!isStation(id)) return GIVES[id as UpgradeId](rank);
  if (rank === 1) {
    const goods = recipesOf(state, id).map((r) => ITEMS[mainOf(r)].name.toLowerCase());
    return goods.length ? `Làm ${goods.join(', ')}` : 'Làm món mới';
  }
  const size = sizeOf(rank);
  const speed = `Nhanh gấp ${times(WORKS.speed ** (rank - 1))}`;
  return size > 1 ? `${speed}, mẻ to gấp ${size}` : speed;
}

export const lackText = (lack: Lack): string =>
  'level' in lack
    ? `Nhà lên cấp ${lack.level}`
    : lack.rank > 1
      ? `${nodeName(lack.node)} cấp ${lack.rank}`
      : nodeName(lack.node);
