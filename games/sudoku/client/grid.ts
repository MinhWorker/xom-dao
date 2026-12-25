/** The grid on the page: 81 cells that change only where their look does. */
import { boxOf, clashes, columnOf, digitsOf, PEERS, rowOf, UNITS } from '../server/game/board.js';
import type { State } from '../server/game/model.js';
import { gridOf, levelAt } from '../server/game/rules.js';
import { el } from './dom.js';
import { glyph, pencilled } from './glyphs.js';

/** How long the wash over a finished unit takes to reach the next cell (ms). */
const SWEEP_MS = 34;

export class Grid {
  /** The cell in hand; -1 for none. */
  selected = -1;
  private readonly cells: HTMLButtonElement[];
  private readonly looks: string[] = [];
  /** The cell whose digit is being written right now. */
  private fresh = -1;

  constructor(
    private readonly board: HTMLElement,
    pick: (cell: number) => void,
  ) {
    this.cells = Array.from({ length: 81 }, (_, cell) => {
      const button = el('button', { class: 'cell' });
      button.dataset.cell = String(cell);
      button.tabIndex = -1;
      if (columnOf(cell) % 3 === 2 && columnOf(cell) < 8) button.classList.add('right');
      if (rowOf(cell) % 3 === 2 && rowOf(cell) < 8) button.classList.add('low');
      return button;
    });
    board.append(...this.cells);
    board.addEventListener('pointerdown', (e) => {
      const cell = (e.target as Element).closest<HTMLElement>('.cell')?.dataset.cell;
      if (cell) pick(Number(cell));
    });
  }

  cell(index: number) {
    return this.cells[index];
  }

  /** The digit in `cell` is drawn stroke by stroke at the next `show`. */
  write(cell: number) {
    this.fresh = cell;
    this.looks[cell] = '';
  }

  show(state: State) {
    const { given } = levelAt(state.level);
    const grid = gridOf(state);
    const wrong = clashes(grid);
    const at = state.done ? -1 : this.selected;
    const same = at < 0 ? 0 : (grid[at] ?? 0);
    this.cells.forEach((button, cell) => {
      const digit = grid[cell] ?? 0;
      const hinted = state.hinted.includes(cell);
      const kind = given[cell] ? 'given' : hinted ? 'hinted' : digit ? 'mark' : 'open';
      const light =
        cell === at
          ? 'at'
          : same && digit === same
            ? 'same'
            : at >= 0 && PEERS[at]?.includes(cell)
              ? 'near'
              : '';
      const look = `${kind} ${light} ${wrong.has(cell) ? 'wrong' : ''}`;
      const notes = digit ? 0 : (state.notes[cell] ?? 0);
      const key = `${look}/${digit}/${notes}/${notes ? same : 0}`;
      if (this.looks[cell] === key) return;
      this.looks[cell] = key;
      for (const name of ['given', 'hinted', 'mark', 'open', 'at', 'same', 'near', 'wrong'])
        button.classList.toggle(name, look.split(' ').includes(name));
      const what = `${digit}/${notes}/${kind}`;
      if (button.dataset.what !== what || cell === this.fresh) {
        button.dataset.what = what;
        if (given[cell]) button.textContent = String(digit);
        else
          button.innerHTML = digit
            ? glyph(digit, cell === this.fresh)
            : notes
              ? pencilled(digitsOf(notes))
              : '';
      }
      button.setAttribute(
        'aria-label',
        `Hàng ${rowOf(cell) + 1} cột ${columnOf(cell) + 1}: ${digit || 'trống'}`,
      );
    });
    this.fresh = -1;
  }

  /** A wash runs over the cells of units just finished, starting at `from`. */
  sweep(units: readonly number[], from: number) {
    const cells = new Set(units.flatMap((unit) => UNITS[unit] ?? []));
    for (const cell of cells) this.wash(cell, distance(cell, from) * SWEEP_MS, 'sweep');
  }

  /** The unit a hint speaks of lights up. */
  point(unit: number) {
    for (const cell of UNITS[unit] ?? []) this.wash(cell, 0, 'point');
  }

  /** The whole grid is done: the wash runs over it from `from`. */
  finish(from: number) {
    for (let cell = 0; cell < 81; cell++) this.wash(cell, distance(cell, from) * 55, 'sweep');
  }

  shake(cell: number) {
    this.wash(cell, 0, 'shake');
  }

  /** Forgets what the cells showed, for another level. */
  clear() {
    this.selected = -1;
    this.looks.length = 0;
    this.board.querySelectorAll('.stamp').forEach((it) => {
      it.remove();
    });
  }

  private wash(cell: number, delay: number, name: string) {
    const button = this.cells[cell];
    if (!button) return;
    button.style.setProperty('--d', `${delay}ms`);
    button.classList.remove('sweep', 'point', 'shake');
    void button.offsetWidth;
    button.classList.add(name);
    button.addEventListener('animationend', () => button.classList.remove(name), { once: true });
  }
}

const distance = (a: number, b: number) =>
  Math.abs(rowOf(a) - rowOf(b)) + Math.abs(columnOf(a) - columnOf(b));

/** The first cell to take in hand on a level: an empty one near the middle. */
export function firstCell(state: State): number {
  const grid = gridOf(state);
  let best = -1;
  for (let cell = 0; cell < 81; cell++)
    if (!grid[cell] && boxOf(cell) === 4 && best < 0) best = cell;
  return best < 0 ? grid.indexOf(0) : best;
}
