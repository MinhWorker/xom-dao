/** The street: every house with its twelve floors, to pick one. */
import { ALL, HOUSES, MOST_STARS, type State } from '../server/game/model.js';
import { isOpen, levelAt, total } from '../server/game/rules.js';
import { sheet } from './art.js';
import { el, flower, flowers, icon } from './dom.js';
import { paintBed, paintDone } from './floor.js';
import { LOOKS } from './houses.js';

const THUMB = 176;
const drawn = new Map<string, HTMLCanvasElement>();

/** A small picture of a floor: finished, or still to be laid. */
function thumb(index: number, done: boolean): HTMLCanvasElement {
  const key = `${index}/${done}`;
  const made = drawn.get(key);
  if (made) return made;
  const level = levelAt(index);
  const s = Math.floor(THUMB / (Math.max(level.width, level.height) + 0.3));
  const [canvas, g] = sheet(THUMB, THUMB);
  const x = Math.round((THUMB - level.width * s) / 2);
  const y = Math.round((THUMB - level.height * s) / 2);
  (done ? paintDone : paintBed)(g, x, y, s, level, ALL[index]?.house ?? 0);
  drawn.set(key, canvas);
  return canvas;
}

export function buildStreet(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về nền đang lát', onclick: back }, icon('back')),
    el('h1', {}, 'Gạch Bông'),
    el('span', { class: 'sum' }, flower(true), `${total(state.stars)}/${ALL.length * MOST_STARS}`),
  );
  const rows = HOUSES.map(({ name }, house) => {
    const levels = ALL.flatMap((l, i) => (l.house === house ? [i] : []));
    const got = levels.reduce((sum, i) => sum + (state.stars[i] ?? 0), 0);
    const any = levels.some((i) => isOpen(state.stars, i));
    return el(
      'section',
      { class: any ? 'house' : 'house shut' },
      el(
        'div',
        { class: 'front', html: LOOKS[house]?.front ?? '' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, flower(true), `${got}/${levels.length * MOST_STARS}`),
      ),
      el(
        'div',
        { class: 'floors' },
        ...levels.map((i, n) => {
          const stars = state.stars[i] ?? 0;
          const may = isOpen(state.stars, i);
          const button = el(
            'button',
            {
              class: `floor${stars ? ' done' : ''}${i === state.level ? ' now' : ''}`,
              label: `${name}, nền ${n + 1}${may ? '' : ', chưa mở'}`,
              disabled: !may,
              onclick: () => open(i),
            },
            thumb(i, stars > 0),
            stars ? flowers(stars) : may ? el('b', {}, String(n + 1)) : icon('lock'),
          );
          return button;
        }),
      ),
    );
  });
  return [head, el('div', { class: 'rows' }, ...rows)];
}
