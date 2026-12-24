/**
 * The goods the farm knows and how many of each the store holds, always in sight: small chips in
 * three columns that only grow downwards.
 */
import { ITEMS, type Item } from '../server/game/content.js';
import { cap } from '../server/game/house.js';
import type { State } from '../server/game/model.js';
import type { Desk } from './hud.js';
import type { Ledger } from './ledger.js';
import { el, type Live, pic } from './live.js';

/** What the fields and yards give, what is dried and milled, and what is cooked. */
const SHELVES: readonly (readonly Item[])[] = [
  [
    'lua-te',
    'lua-nep',
    'lua-thom',
    'lua-st',
    'lua-non',
    'dau-xanh',
    'rom',
    'cam',
    'trau',
    'trung',
    'nam',
  ],
  [
    'thoc-te',
    'thoc-nep',
    'thoc-thom',
    'thoc-st',
    'gao-te',
    'gao-nep',
    'gao-thom',
    'gao-st',
    'tam',
    'bot',
  ],
  [
    'xoi',
    'com-tam',
    'chao',
    'banh-trang',
    'bun',
    'banh-chung',
    'com',
    'ruou',
    'pho',
    'banh-cuon',
    'qua-tet',
  ],
];

/**
 * The goods on each shelf, in the order the farm came to know them: a new one goes under the
 * others, so none ever moves.
 */
export const shelvesOf = (known: readonly Item[]): Item[][] =>
  SHELVES.map((shelf) => known.filter((item) => shelf.includes(item)));

/** Room on a chip for four digits: 9500, then 12k. */
export const brief = (n: number) =>
  n < 10_000 ? String(Math.round(n)) : `${Math.floor(n / 1000)}k`;

/** How full the store is of a good: `near` from 85%. */
export const fullness = (have: number, most: number) =>
  have >= most ? 'full' : have >= most * 0.85 ? 'near' : '';

/** The shelves change their size when this does. */
export const shelfKey = (state: State) => `${state.known.length}:${brief(cap(state)).length}`;

/** Builds the shelves and gives what writes the amounts anew, for every frame in which one is counted. */
export function buildGoods(live: Live, desk: Desk, ledger: Ledger): () => void {
  const s = desk.state;
  const box = document.getElementById('goods') as HTMLElement;
  let met: Set<Item> | null = null;
  let writes: (() => void)[] = [];
  live.watch(
    () => brief(cap(s())).length,
    (digits) => box.style.setProperty('--digits', String(digits)),
  );
  live.watch(
    () => s().known.length,
    () => {
      const { known } = s();
      const old = met ?? new Set(known);
      met = new Set(known);
      writes = [];
      const chips = known.map((item) => [item, chipOf(item, !old.has(item))] as const);
      const at = new Map(chips);
      box.replaceChildren(
        ...shelvesOf(known)
          .filter((shelf) => shelf.length)
          .map((shelf) =>
            el('div', { class: 'shelf-col' }, ...shelf.map((item) => at.get(item) ?? null)),
          ),
      );
    },
  );
  return () => {
    for (const write of writes) write();
  };

  function chipOf(item: Item, fresh: boolean) {
    const level = el('i', { class: 'level' });
    const amount = el('b');
    const top = el('small');
    const chip = el(
      'button',
      {
        class: `chip${fresh ? ' fresh' : ''}`,
        label: ITEMS[item].name,
        title: ITEMS[item].name,
        onclick: () => desk.good(item),
      },
      level,
      pic(item),
      el('span', {}, amount, top),
    );
    chip.dataset.good = item;
    let said = '';
    let limit = 0;
    let share = -1;
    let state = '';
    const write = () => {
      const have = ledger.tally.shown(item);
      const most = cap(s());
      const text = brief(have);
      if (text !== said) amount.textContent = said = text;
      if (most !== limit) {
        limit = most;
        top.textContent = `/${brief(most)}`;
      }
      const now = Math.round(Math.min(1, have / most) * 40) / 40;
      if (now !== share) {
        share = now;
        level.style.transform = `scaleX(${now})`;
      }
      const full = fullness(Math.round(have), most);
      if (full !== state) {
        state = full;
        chip.classList.toggle('near', full === 'near');
        chip.classList.toggle('full', full === 'full');
      }
      chip.classList.toggle('none', text === '0');
    };
    writes.push(write);
    write();
    return chip;
  }
}
