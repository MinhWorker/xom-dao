/** `?splash`: the paper on the café table from right above, which the Hub's art is made from (`scripts/splash.mjs`). */
import { boxOf } from '../server/game/board.js';
import { levelAt } from '../server/game/rules.js';
import { glass, PEN } from './art.js';
import { el } from './dom.js';
import { glyph } from './glyphs.js';

const LEVEL = 34;

export function stage() {
  document.body.classList.add('splash');
  const { given, answer } = levelAt(LEVEL);
  const board = el(
    'div',
    { class: 'board' },
    ...answer.map((digit, cell) => {
      const there = given[cell] || (cell * 37) % 83 < 34;
      const node = el('div', {
        class: `cell ${given[cell] ? 'given' : 'mark'}${cell % 9 === 2 || cell % 9 === 5 ? ' right' : ''}${
          Math.floor(cell / 9) % 3 === 2 && cell < 72 ? ' low' : ''
        }${boxOf(cell) === 4 ? ' near' : ''}`,
      });
      if (given[cell]) node.textContent = String(digit);
      else if (there) node.innerHTML = glyph(digit);
      return node;
    }),
  );
  const paper = el(
    'div',
    { class: 'spread' },
    el('div', { class: 'plate' }, el('b', {}, 'Báo Xóm Đảo')),
    board,
  );
  document.body.replaceChildren(
    el('div', { class: 'table' }),
    paper,
    el('i', { class: 'glass', html: glass('splash') }),
    el('i', { class: 'biro', html: PEN }),
    el('div', { class: 'dusk' }),
  );
  document.body.setAttribute('data-ready', '');
}
