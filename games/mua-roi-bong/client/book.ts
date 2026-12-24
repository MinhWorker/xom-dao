/** The page of levels: the troupe's puppets by chapter, each a shadow on a small screen once it was made. */
import { CHAPTERS, LEVELS } from '../server/game/levels.js';
import type { State } from '../server/game/model.js';
import { allLanterns, isOpen, lanterns, pictureOf } from '../server/game/rules.js';
import { COLS, ROWS } from '../server/game/shadow.js';
import { LOOKS } from './backdrop.js';
import { el, icon, lantern } from './dom.js';
import { WORDS } from './words.js';

const pictures = new Map<number, string>();
/** A level's picture as an image of its shadow. */
function thumbnail(index: number): string {
  let url = pictures.get(index);
  if (url) return url;
  const mask = pictureOf(index);
  const canvas = document.createElement('canvas');
  canvas.width = COLS;
  canvas.height = ROWS;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = g.createImageData(COLS, ROWS);
  mask.forEach((on, i) => {
    const o = ((ROWS - 1 - Math.floor(i / COLS)) * COLS + (i % COLS)) * 4;
    image.data.set([38, 20, 14, on ? 255 : 0], o);
  });
  g.putImageData(image, 0, 0);
  url = canvas.toDataURL();
  pictures.set(index, url);
  return url;
}

export function buildBook(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'back', label: 'Về màn đang chơi', onclick: back }, icon('back')),
    el('h1', {}, 'Múa Rối Bóng'),
    el('span', { class: 'sum' }, lantern(true), `${allLanterns(state)}/${LEVELS.length * 3}`),
  );
  const chapters = CHAPTERS.map(({ name }, chapter) => {
    const levels = LEVELS.flatMap((l, i) => (l.chapter === chapter ? [i] : []));
    const got = levels.reduce((sum, i) => sum + lanterns(state.lit[i] ?? 0), 0);
    const part = el(
      'section',
      {},
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('span', { class: 'sum' }, lantern(true), `${got}/${levels.length * 3}`),
      ),
      el(
        'ol',
        {},
        ...levels.map((i, n) => {
          const bits = state.lit[i] ?? 0;
          const may = isOpen(state, i);
          const words = WORDS[LEVELS[i]?.id ?? ''];
          const title = bits ? (words?.name ?? '') : `Màn ${n + 1}`;
          const screen = el('span', { class: 'screen' });
          if (bits) screen.style.backgroundImage = `url(${thumbnail(i)})`;
          else screen.append(may ? '?' : icon('lock'));
          const button = el(
            'button',
            {
              class: `${bits ? 'puppet made' : 'puppet'}${i === state.level ? ' now' : ''}`,
              label: may ? `${name}, ${title}` : `${name}, màn ${n + 1}, chưa mở`,
              disabled: !may,
              onclick: () => open(i),
            },
            screen,
            el('b', {}, title),
            el('span', { class: 'row' }, ...[1, 2, 4].map((bit) => lantern((bits & bit) > 0))),
          );
          return el('li', {}, button);
        }),
      ),
    );
    part.style.setProperty('--cloth', LOOKS[chapter]?.cloth[0] ?? '');
    part.style.setProperty('--room', LOOKS[chapter]?.room[0] ?? '');
    return part;
  });
  return [head, ...chapters];
}
