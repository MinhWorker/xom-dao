/** The page of levels: a band for each place, a small map of the yard for each level. */
import { ALL, MOST_BONES, PLACES, type State } from '../server/game/model.js';
import { isOpen, levelAt, total } from '../server/game/rules.js';
import { bone, bones, el, icon } from './dom.js';
import { LOOKS, type Look } from './looks.js';

const NS = 'http://www.w3.org/2000/svg';

/** A yard from straight above, as small as a button. */
function map(index: number, look: Look): SVGSVGElement {
  const { width, height, ground, boxes, pups } = levelAt(index);
  const [, , floor, wall] = look.page;
  const svg = document.createElementNS(NS, 'svg');
  const side = Math.max(width, height);
  svg.setAttribute(
    'viewBox',
    `${(width - side) / 2 - 0.3} ${(height - side) / 2 - 0.3} ${side + 0.6} ${side + 0.6}`,
  );
  svg.setAttribute('aria-hidden', 'true');
  const put = (name: string, attrs: Record<string, string | number>) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.append(node);
  };
  put('rect', {
    x: -0.2,
    y: -0.2,
    width: width + 0.4,
    height: height + 0.4,
    rx: 0.4,
    fill: floor,
  });
  const COLOR = { wall, water: '#45b4e0', plate: '#ffc42e', gate: '#e8402f', floor: '' };
  ground.forEach((g, i) => {
    if (g === 'floor') return;
    const [x, y] = [i % width, Math.floor(i / width)];
    const gap = g === 'plate' || g === 'gate' ? 0.16 : -0.02;
    put('rect', {
      x: x + gap,
      y: y + gap,
      width: 1 - gap * 2,
      height: 1 - gap * 2,
      rx: 0.12,
      fill: COLOR[g],
    });
  });
  for (const { kind, at } of boxes) {
    const [x, y] = [at % width, Math.floor(at / width)];
    if (kind === 'barrel') put('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.38, fill: '#2f86d6' });
    else
      put('rect', {
        x: x + 0.12,
        y: y + 0.12,
        width: 0.76,
        height: 0.76,
        rx: 0.08,
        fill: '#a9672f',
      });
  }
  for (const at of pups)
    put('circle', {
      cx: (at % width) + 0.5,
      cy: Math.floor(at / width) + 0.5,
      r: 0.36,
      fill: '#fff',
    });
  return svg;
}

export function buildTown(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về màn đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Tìm Cún Con'),
    el('span', { class: 'sum' }, bone(true), `${total(state.bones)}/${ALL.length * MOST_BONES}`),
  );
  const bands = PLACES.map(({ name }, place) => {
    const levels = ALL.flatMap((l, i) => (l.place === place ? [i] : []));
    const got = levels.reduce((sum, i) => sum + (state.bones[i] ?? 0), 0);
    const look = LOOKS[place] as Look;
    const band = el(
      'section',
      { class: levels.some((i) => isOpen(state.bones, i)) ? 'band' : 'band shut' },
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, bone(true), `${got}/${levels.length * MOST_BONES}`),
      ),
      el(
        'ol',
        {},
        ...levels.map((i, n) => {
          const has = state.bones[i] ?? 0;
          const may = isOpen(state.bones, i);
          const button = el(
            'button',
            {
              class: i === state.level ? 'field now' : 'field',
              label: `${name}, màn ${n + 1}${may ? '' : ', chưa mở'}`,
              disabled: !may,
              onclick: () => open(i),
            },
            el('b', {}, String(n + 1)),
            has ? bones(has) : !may && icon('lock'),
          );
          button.prepend(map(i, look));
          return el('li', {}, button);
        }),
      ),
    );
    band.style.setProperty('--land', look.page[0]);
    band.style.setProperty('--ink', look.page[1]);
    return band;
  });
  return [head, ...bands];
}
