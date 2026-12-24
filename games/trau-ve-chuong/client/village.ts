/** The page of levels: a band for each place, a muddy field for each level. */
import { ALL, MOST_BELLS, PLACES, type State } from '../server/game/model.js';
import { isOpen, levelAt, total } from '../server/game/rules.js';
import { bell, bells, el, icon } from './dom.js';
import { LOOKS } from './looks.js';

const NS = 'http://www.w3.org/2000/svg';

/** A level's field from straight above, as small as a button. */
function map(index: number, mud: string): SVGSVGElement {
  const { width, height, ground, hay, ducks } = levelAt(index);
  const svg = document.createElementNS(NS, 'svg');
  const side = Math.max(width, height);
  svg.setAttribute(
    'viewBox',
    `${(width - side) / 2 - 0.2} ${(height - side) / 2 - 0.2} ${side + 0.4} ${side + 0.4}`,
  );
  svg.setAttribute('aria-hidden', 'true');
  const put = (name: string, attrs: Record<string, string | number>) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.append(node);
  };
  ground.forEach((g, i) => {
    if (g === 'rice') return;
    const [x, y] = [i % width, Math.floor(i / width)];
    put('rect', {
      x: x - 0.04,
      y: y - 0.04,
      width: 1.08,
      height: 1.08,
      rx: 0.16,
      fill: g === 'ditch' ? '#58c4e0' : mud,
    });
  });
  ground.forEach((g, i) => {
    const [cx, cy] = [(i % width) + 0.5, Math.floor(i / width) + 0.5];
    if (g === 'stump') put('circle', { cx, cy, r: 0.3, fill: '#e8bd84' });
    if (hay.includes(i)) put('circle', { cx, cy, r: 0.34, fill: '#ffd25a' });
    if (ducks.includes(i)) put('circle', { cx, cy, r: 0.24, fill: '#fff' });
  });
  return svg;
}

export function buildVillage(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về ruộng đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Trâu Về Chuồng'),
    el('span', { class: 'sum' }, bell(true), `${total(state.bells)}/${ALL.length * MOST_BELLS}`),
  );
  const bands = PLACES.map(({ name }, place) => {
    const levels = ALL.flatMap((l, i) => (l.place === place ? [i] : []));
    const got = levels.reduce((sum, i) => sum + (state.bells[i] ?? 0), 0);
    const look = LOOKS[place];
    const band = el(
      'section',
      { class: levels.some((i) => isOpen(state.bells, i)) ? 'band' : 'band shut' },
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, bell(true), `${got}/${levels.length * MOST_BELLS}`),
      ),
      el(
        'ol',
        {},
        ...levels.map((i, n) => {
          const has = state.bells[i] ?? 0;
          const may = isOpen(state.bells, i);
          const button = el(
            'button',
            {
              class: i === state.level ? 'field now' : 'field',
              label: `${name}, ruộng ${n + 1}${may ? '' : ', chưa mở'}`,
              disabled: !may,
              onclick: () => open(i),
            },
            el('b', {}, String(n + 1)),
            has ? bells(has) : !may && icon('lock'),
          );
          button.prepend(map(i, look?.mud ?? '#96643f'));
          return el('li', {}, button);
        }),
      ),
    );
    band.style.setProperty('--land', look?.page[0] ?? '');
    band.style.setProperty('--ink', look?.page[1] ?? '');
    return band;
  });
  return [head, ...bands];
}
