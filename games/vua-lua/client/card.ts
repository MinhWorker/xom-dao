/** The small card over the scene: one workshop just tapped, or the weather. */
import {
  ITEMS,
  SEASONS,
  STATIONS,
  type StationId,
  WEATHER,
  type Weather,
} from '../server/game/content.js';
import { seasonOf, up } from '../server/game/house.js';
import type { State } from '../server/game/model.js';
import { SEASON_DAYS, WORKS } from '../server/game/tuning.js';
import { buildCost, haltOf, mainOf, recipesOf, tierOf, timeOf } from '../server/game/works.js';
import type { Desk } from './hud.js';
import { el, type Live, pic } from './live.js';
import { buy, statusOf } from './panels.js';

export type Card = { station: StationId } | 'sky';

/** The card is built again when this changes. */
export const cardKey = (state: State, card: Card) =>
  card === 'sky'
    ? `sky:${state.day}:${state.weather}:${state.ahead}`
    : `${card.station}:${state.works[card.station]?.level ?? 0}`;

export const buildCard = (live: Live, desk: Desk, card: Card, more: (id: StationId) => void) =>
  card === 'sky' ? sky(desk.state()) : station(live, desk, card.station, more);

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
      buy(live, desk, 'Dựng', () => buildCost(s(), id), { act: 'build', station: id }),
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
