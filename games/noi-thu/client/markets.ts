/** The page of markets: every level as a boat, to pick one. */
import { LEVELS, MARKETS } from '../server/game/levels.js';
import type { State } from '../server/game/model.js';
import { isOpen, sum } from '../server/game/rules.js';
import { ANIMALS, svgOf } from './animals.js';
import { el, icon, star, stars } from './dom.js';
import { lookOf } from './looks.js';

/** The animals that wait at each market's name. */
const GUESTS = [
  [0, 1, 7],
  [6, 8, 21],
  [5, 13, 3],
  [2, 23, 10],
  [16, 4, 18],
  [20, 15, 9],
];

export function buildMarkets(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'board back', label: 'Về màn đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Nối Thú Chợ Nổi'),
    el('span', { class: 'sum' }, star(true), `${sum(state.stars)}/${LEVELS.length * 3}`),
    el('span', { class: 'sum' }, icon('coin'), sum(state.coins).toLocaleString('vi-VN')),
  );
  const rows = MARKETS.map(({ name, time }, market) => {
    const look = lookOf(market);
    const levels = LEVELS.flatMap((l, i) => (l.market === market ? [i] : []));
    const section = el(
      'section',
      { class: levels.some((i) => isOpen(state.stars, i)) ? 'market' : 'market shut' },
      el(
        'div',
        { class: 'sign' },
        el('h2', {}, name),
        el('p', {}, time),
        el('div', {
          class: 'guests',
          html: (GUESTS[market] ?? [])
            .map((k) => svgOf(ANIMALS[k] as (typeof ANIMALS)[number]))
            .join(''),
        }),
      ),
      el(
        'div',
        { class: 'boats' },
        ...levels.map((i, n) => {
          const may = isOpen(state.stars, i);
          const got = state.stars[i] ?? 0;
          return el(
            'button',
            {
              class: `boat${got ? ' done' : ''}${i === state.level ? ' now' : ''}`,
              label: `${name}, màn ${n + 1}${may ? '' : ', chưa mở'}`,
              disabled: !may,
              onclick: () => open(i),
            },
            el('b', {}, may ? String(n + 1) : icon('lock')),
            stars(got),
          );
        }),
      ),
    );
    section.style.setProperty('--far', look.water[0]);
    section.style.setProperty('--near', look.water[1]);
    section.style.setProperty('--hull', look.hull[0]);
    section.style.setProperty('--shade', look.hull[1]);
    section.style.setProperty('--stripe', look.hull[2]);
    return section;
  });
  return [head, el('div', { class: 'rows' }, ...rows)];
}
