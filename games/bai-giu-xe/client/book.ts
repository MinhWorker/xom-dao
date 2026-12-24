/** The page of levels: a book of parking tickets, a leaf for each lot. */
import { ALL, MOST_HELMETS, PLACES, type State } from '../server/game/model.js';
import { count, isOpen, total } from '../server/game/rules.js';
import { el, helmet, helmets, icon } from './dom.js';
import { LOOKS } from './looks.js';

export function buildBook(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về bãi đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Bãi Giữ Xe'),
    el(
      'span',
      { class: 'sum' },
      helmet(true),
      `${total(state.helmets)}/${ALL.length * MOST_HELMETS}`,
    ),
  );
  const bands = PLACES.map(({ name }, place) => {
    const levels = ALL.flatMap((l, i) => (l.place === place ? [i] : []));
    const got = levels.reduce((sum, i) => sum + count(state.helmets[i] ?? 0), 0);
    const band = el(
      'section',
      { class: levels.some((i) => isOpen(state.helmets, i)) ? 'band' : 'band shut' },
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, helmet(true), `${got}/${levels.length * MOST_HELMETS}`),
      ),
      el(
        'ol',
        {},
        ...levels.map((i, n) => {
          const has = count(state.helmets[i] ?? 0);
          const may = isOpen(state.helmets, i);
          return el(
            'li',
            {},
            el(
              'button',
              {
                class: i === state.level ? 'leaf now' : has ? 'leaf used' : 'leaf',
                label: `${name}, bãi ${n + 1}${may ? '' : ', chưa mở'}`,
                disabled: !may,
                onclick: () => open(i),
              },
              el('b', {}, String(n + 1)),
              may ? helmets(has) : icon('lock'),
            ),
          );
        }),
      ),
    );
    const [land = '', ink = ''] = LOOKS[place]?.page ?? [];
    band.style.setProperty('--land', land);
    band.style.setProperty('--ink', ink);
    return band;
  });
  return [head, ...bands];
}
