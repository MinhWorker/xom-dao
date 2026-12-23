/** What the game says about its own rules, worked out from the tables. */
import {
  CROP_IDS,
  CROPS,
  CUSTOMER_IDS,
  CUSTOMERS,
  RECIPE_IDS,
  RECIPES,
  STATION_IDS,
  STATIONS,
  UPGRADE_IDS,
  UPGRADES,
} from '../server/game/content.js';
import { HEIR, ORDERS } from '../server/game/tuning.js';
import { mainOf } from '../server/game/works.js';
import { CROP_ICON, type IconId } from './icons.js';

export interface News {
  icon: IconId;
  text: string;
}

/** What a level opens. */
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
  if (level === 2) news.push({ icon: 'ui:nguoi', text: 'Thuê người làm' });
  if (level === ORDERS.feastLevel) news.push({ icon: 'le:0', text: 'Đơn lễ hội mỗi đầu mùa' });
  if (level === HEIR.level) news.push({ icon: 'ui:vang', text: 'Truyền ruộng cho đời sau' });
  for (const id of UPGRADE_IDS)
    if (UPGRADES[id].level === level) news.push({ icon: `do:${id}`, text: UPGRADES[id].name });
  return news;
}
