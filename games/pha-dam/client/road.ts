/** The page of levels: a sheet of paper for each place, and on it a small print of each castle. */
import { ALL, MOST_SEALS, PLACES, type State } from '../server/game/model.js';
import { FORMS, type Form, pieceOf } from '../server/game/pieces.js';
import { countSeals, isOpen, levelAt, total } from '../server/game/rules.js';
import { el, icon, seal, seals } from './dom.js';
import { DYE } from './ink.js';
import { LOOKS, type Place } from './places.js';

const NS = 'http://www.w3.org/2000/svg';
const FILLS = { t: DYE.straw, s: DYE.shell, d: DYE.stone } as const;

/** A castle, as small as a button. */
function castle(index: number, look: Place): SVGSVGElement {
  const { bodies, land, shelves } = levelAt(index);
  const xs = bodies.map((b) => b.x);
  const left = Math.min(...xs) - 1.6;
  const right = Math.max(...xs) + 1.6;
  const top = Math.max(...bodies.map((b) => b.y + pieceOf(b.kind).size[1] / 2)) + 0.5;
  const side = Math.max(right - left, top / 0.6, 10);
  const mid = (left + right) / 2;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${mid - side / 2} ${-side * 0.6} ${side} ${side * 0.75}`);
  svg.setAttribute('aria-hidden', 'true');
  const put = (name: string, attrs: Record<string, string | number>) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    svg.append(node);
  };
  const ink = { stroke: DYE.ink, 'stroke-width': side / 70 };
  if (land.length > 1) put('rect', { x: -20, y: 0.7, width: 80, height: 9, fill: look.water });
  for (const tops of land)
    put('path', {
      d: `M${tops[0]?.[0]} 9 ${tops.map(([x, y]) => `L${x} ${-y}`).join(' ')} L${tops[tops.length - 1]?.[0]} 9 Z`,
      fill: look.soil,
      ...ink,
    });
  for (const { x, y, w } of shelves)
    put('rect', { x: x - w / 2, y: -y, width: w, height: 0.35, fill: DYE.brown, ...ink });
  for (const { kind, x, y } of bodies) {
    const { what, size } = pieceOf(kind);
    const [w, h] = size;
    if (what === 'rat') put('circle', { cx: x, cy: -y, r: w / 2, fill: DYE.red, ...ink });
    else if (kind[1] === 'o') put('circle', { cx: x, cy: -y, r: w / 2, fill: DYE.shell, ...ink });
    else if (kind[1] === 'r') {
      const [rw, rh] = FORMS[kind[1] as Form];
      put('path', {
        d: `M${x - rw / 2} ${-y + rh / 3} h${rw} L${x} ${-y - (rh * 2) / 3} Z`,
        fill: FILLS[kind[0] as keyof typeof FILLS],
        ...ink,
      });
    } else
      put('rect', {
        ...{ x: x - w / 2, y: -y - h / 2, width: w, height: h, ...ink },
        fill:
          what === 'block'
            ? FILLS[kind[0] as keyof typeof FILLS]
            : kind === 'g'
              ? DYE.yellow
              : DYE.brick,
      });
  }
  return svg;
}

export function buildRoad(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về màn đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Phá Đám Cưới Chuột'),
    el(
      'span',
      { class: 'sum' },
      seal('rats', true),
      `${total(state.seals)}/${ALL.length * MOST_SEALS}`,
    ),
  );
  const sheets = PLACES.map(({ name }, place) => {
    const levels = ALL.flatMap((l, i) => (l.place === place ? [i] : []));
    const got = levels.reduce((sum, i) => sum + countSeals(state.seals[i] ?? 0), 0);
    const look = LOOKS[place] as Place;
    const page = el(
      'section',
      { class: 'sheet' },
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, seal('rats', true), `${got}/${levels.length * MOST_SEALS}`),
      ),
      el(
        'ol',
        {},
        ...levels.map((i, n) => {
          const has = state.seals[i] ?? 0;
          const may = isOpen(state.seals, i);
          const button = el(
            'button',
            {
              class: i === state.level ? 'spot now' : 'spot',
              label: `${name}, màn ${n + 1}${may ? '' : ', chưa mở'}`,
              disabled: !may,
              onclick: () => open(i),
            },
            el(
              'span',
              { class: 'name' },
              el('b', {}, String(n + 1)),
              has ? seals(has) : !may && icon('lock'),
            ),
          );
          button.prepend(castle(i, look));
          return el('li', {}, button);
        }),
      ),
    );
    page.style.setProperty('--sheet', look.page[0]);
    page.style.setProperty('--on', look.page[1]);
    return page;
  });
  return [head, ...sheets];
}
