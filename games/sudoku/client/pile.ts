/** The pile of papers: every grade with its levels, to pick one. */
import { ALL, GRADES, MOST_STARS, type State } from '../server/game/model.js';
import { total } from '../server/game/rules.js';
import { el, icon, star, stars } from './dom.js';

/** A level's givens as small print, in a box of 9 × 9. */
function thumb(written: string, done: boolean) {
  const cells = (some: (c: string) => boolean) =>
    [...written]
      .map((c, i) =>
        some(c) ? `M${(i % 9) + 0.12} ${Math.floor(i / 9) + 0.12}h.76v.76h-.76z` : '',
      )
      .join('');
  return `<svg viewBox="-.3 -.3 9.600 9.600" aria-hidden="true"><path class="lines" d="M0 0H9V9H0zM3 0V9M6 0V9M0 3H9M0 6H9"/><path class="print" d="${cells((c) => c !== '.')}"/>${
    done ? `<path class="ink" d="${cells((c) => c === '.')}"/>` : ''
  }</svg>`;
}

const MOST = ALL.reduce((sum, { grade }) => sum + MOST_STARS * (GRADES[grade]?.worth ?? 1), 0);

export function buildPile(
  state: State,
  grade: number,
  on: { open(level: number): void; back(): void; turn(grade: number): void },
): HTMLElement[] {
  const levels = ALL.flatMap((l, i) => (l.grade === grade ? [i] : []));
  const drafts = new Set(state.drafts.map(([level]) => level));
  return [
    el(
      'header',
      {},
      el('button', { class: 'back', label: 'Về đề đang giải', onclick: on.back }, icon('back')),
      el('h1', {}, 'Sudoku'),
      el('p', { class: 'sum' }, el('b', {}, String(total(state.stars))), `/${MOST} điểm`),
    ),
    el(
      'nav',
      {},
      ...GRADES.map(({ name }, i) => {
        const of = ALL.flatMap((l, n) => (l.grade === i ? [state.stars[n] ?? 0] : []));
        return el(
          'button',
          { class: i === grade ? 'on' : '', onclick: () => on.turn(i) },
          el('b', {}, name),
          el('span', {}, `${of.filter(Boolean).length}/${of.length}`),
        );
      }),
    ),
    el(
      'div',
      { class: 'levels' },
      ...levels.map((i, n) => {
        const got = state.stars[i] ?? 0;
        const now = i === state.level;
        const begun = drafts.has(i) || (now && !state.done && state.marks.some(Boolean));
        return el(
          'button',
          {
            class: `level${got ? ' done' : ''}${now ? ' now' : ''}`,
            label: `Đề ${n + 1}${got ? `, ${got} sao` : begun ? ', đang giải' : ''}`,
            onclick: () => on.open(i),
          },
          el('i', { class: 'thumb', html: thumb(ALL[i]?.written ?? '', got > 0) }),
          el('b', {}, String(n + 1)),
          got ? stars(got) : begun ? icon('note') : false,
        );
      }),
    ),
  ];
}

/** What a star is worth in a grade, as the end of a level counts it. */
export const worth = (grade: number, n: number) =>
  el('p', { class: 'worth' }, `+${n * (GRADES[grade]?.worth ?? 1)}`, star(true));
