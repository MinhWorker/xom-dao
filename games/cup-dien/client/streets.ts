/** The list of levels: a wall of enamel house numbers, one alley after another. */
import { LEVELS, PLACES } from '../server/game/levels.js';
import type { State } from '../server/game/model.js';
import { allBulbs, bulbCount, isOpen } from '../server/game/rules.js';
import { addressOf, BULBS } from './words.js';

export function bulbs(bits: number): HTMLElement[] {
  return BULBS.map(({ bit }) => {
    const i = document.createElement('i');
    i.className = `bulb${bits & bit ? ' on' : ''}`;
    return i;
  });
}

export function drawStreets(list: HTMLElement, state: State, open: (level: number) => void) {
  let level = 0;
  list.replaceChildren(
    ...PLACES.map(({ name, levels }) => {
      const part = document.createElement('section');
      const title = document.createElement('h2');
      const grid = document.createElement('ol');
      let got = 0;
      for (let n = 0; n < levels; n++, level++) {
        const mine = level;
        const bits = state.bulbs[mine] ?? 0;
        got += bulbCount(bits);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'plate';
        button.textContent = addressOf(mine);
        button.disabled = !isOpen(state, mine);
        button.setAttribute('aria-label', `Số ${addressOf(mine)}, ${bulbCount(bits)} bóng`);
        if (mine === state.level) button.setAttribute('aria-current', 'true');
        button.addEventListener('click', () => open(mine));
        const row = document.createElement('div');
        row.className = 'bulbs';
        row.append(...bulbs(bits));
        const item = document.createElement('li');
        item.append(button, row);
        grid.append(item);
      }
      const count = document.createElement('span');
      count.textContent = `${got}/${levels * 3}`;
      title.append(name, count);
      part.append(title, grid);
      return part;
    }),
  );
}

export const sumOf = (state: State) => `${allBulbs(state)}/${LEVELS.length * 3} bóng`;
