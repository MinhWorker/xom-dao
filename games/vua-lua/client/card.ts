/** The small card over the scene: one workshop, good or customer just tapped, or the weather. */
import {
  IN_SEASON,
  ITEMS,
  type Item,
  SEASONS,
  STATIONS,
  type StationId,
  WEATHER,
  type Weather,
} from '../server/game/content.js';
import { cap, seasonOf, up, worth } from '../server/game/house.js';
import type { State } from '../server/game/model.js';
import { buildCost, isOpen, lacksOf } from '../server/game/tree.js';
import { SEASON_DAYS, WORKS } from '../server/game/tuning.js';
import { haltOf, mainOf, recipesOf, tierOf, timeOf } from '../server/game/works.js';
import { money, number } from './format.js';
import { type Desk, orderCard } from './hud.js';
import { el, type Live, pic } from './live.js';
import { buy, lots, statusOf } from './panels.js';
import { lackText } from './words.js';

export type Card = { station: StationId } | { good: Item } | { order: number } | 'sky';

/** The card is built again when this changes. */
export const cardKey = (state: State, card: Card) =>
  card === 'sky'
    ? `sky:${state.day}:${state.weather}:${state.ahead}`
    : 'good' in card
      ? `good:${card.good}`
      : 'order' in card
        ? `order:${card.order}`
        : `${card.station}:${state.works[card.station]?.level ?? 0}:${isOpen(state, card.station)}`;

export const buildCard = (live: Live, desk: Desk, card: Card, more: (id: StationId) => void) =>
  card === 'sky'
    ? sky(desk.state())
    : 'good' in card
      ? good(live, desk, card.good)
      : 'order' in card
        ? desk
            .state()
            .orders.filter((o) => o.id === card.order)
            .map((o) => orderCard(live, desk, o, () => desk.guest(o.id)))
        : station(live, desk, card.station, more);

function good(live: Live, desk: Desk, item: Item) {
  const s = desk.state;
  const tone = () =>
    s().hot === item
      ? 'Đang sốt hàng'
      : IN_SEASON[seasonOf(s())]?.includes(item)
        ? 'Đúng mùa'
        : s().market[item] < 0.6
          ? 'Đang rớt giá'
          : '';
  return [
    el(
      'div',
      { class: 'big' },
      pic(item),
      el(
        'div',
        {},
        el('h2', {}, ITEMS[item].name),
        live.text(
          el('small'),
          () =>
            `Có ${number(s().store[item])}/${number(cap(s()))} · giá ${money(worth(s(), item) * s().market[item])}`,
        ),
        live.text(el('small', { class: 'tone' }), tone),
      ),
      el('button', { class: 'plain to', onclick: () => desk.find(item) }, 'Nơi làm'),
    ),
    lots(live, desk, item),
  ];
}

/** What a day's weather does to the fields and the drying yard. */
const does = (weather: Weather) => {
  const { grow, dry, water } = WEATHER[weather];
  return [
    grow > 1 ? 'Lúa lớn nhanh' : grow < 0.9 ? 'Lúa lớn chậm' : '',
    water > 0 ? 'ruộng tự đầy nước' : water < -3 ? 'ruộng mau cạn' : '',
    dry === 0 ? 'không phơi được' : dry > 1 ? 'phơi mau khô' : '',
  ]
    .filter(Boolean)
    .join(', ');
};

function sky(state: State) {
  const left = SEASON_DAYS - (state.day % SEASON_DAYS);
  return [
    el(
      'div',
      { class: 'big' },
      pic(`troi:${state.weather}`),
      el(
        'div',
        {},
        el('h2', {}, WEATHER[state.weather].name),
        el('small', {}, does(state.weather)),
      ),
    ),
    el(
      'div',
      { class: 'days' },
      el('span', {}, `Mùa ${SEASONS[seasonOf(state)]?.toLowerCase()}, còn ${left} ngày`),
      ...state.ahead
        .slice(0, 1 + up(state, 'dai-bao'))
        .map((w, i) =>
          el('span', { class: 'day' }, el('small', {}, i ? `+${i + 1}` : 'Mai'), pic(`troi:${w}`)),
        ),
    ),
  ];
}

function station(live: Live, desk: Desk, id: StationId, more: (id: StationId) => void) {
  const s = desk.state;
  const { name, tiers } = STATIONS[id];
  const works = s().works[id];
  if (!works)
    return [
      el(
        'div',
        { class: 'big' },
        pic(`xuong:${id}`),
        el(
          'div',
          {},
          el('h2', {}, name),
          el(
            'small',
            {},
            recipesOf(s(), id)
              .map((r) => ITEMS[mainOf(r)].name)
              .join(', '),
          ),
        ),
      ),
      isOpen(s(), id)
        ? buy(live, desk, 'Dựng', () => buildCost(s(), id), { act: 'build', station: id })
        : el(
            'button',
            { class: 'plain', onclick: () => desk.tree(id) },
            pic('ui:cay'),
            el('span', {}, `Cần ${lacksOf(s(), id).map(lackText).join(', ')}`),
          ),
    ];
  const now = () => s().works[id] ?? works;
  const bar = el('i');
  live.fill(bar, () => (now().done >= 0 ? now().done / timeOf(now().batch, now().size) : 0));
  return [
    el(
      'div',
      { class: 'big' },
      pic(`xuong:${id}`),
      el(
        'div',
        {},
        el('h2', {}, `${tiers[tierOf(works.level)]} · cấp ${works.level}`),
        live.flag(
          live.text(el('small'), () => statusOf(s(), id)),
          'warn',
          () => haltOf(s(), id) !== null,
        ),
        el('span', { class: 'track' }, bar),
      ),
    ),
    el(
      'div',
      { class: 'pair' },
      el('button', { class: 'plain', onclick: () => more(id) }, 'Món và người làm'),
      works.level < WORKS.top
        ? buy(live, desk, 'Nâng', () => buildCost(s(), id), { act: 'raise', station: id })
        : el('span', { class: 'cap' }, 'Đã hết cấp'),
    ),
  ];
}
