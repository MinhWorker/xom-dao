/** The dive chart: all waters one under another, a hexagon for each level, alive once it is solved. */
import { ALL, type State, ZONES } from '../server/game/model.js';
import { isOpen, total } from '../server/game/rules.js';
import { el, icon, pearls } from './dom.js';
import { depthOf, WATERS } from './waters.js';

export function buildChart(
  state: State,
  { open, back }: { open(level: number): void; back(): void },
): HTMLElement[] {
  const head = el(
    'header',
    {},
    el('button', { class: 'key', label: 'Về rạn đang lặn', onclick: back }, icon('back')),
    el('h1', {}, 'Bản đồ lặn'),
    el(
      'p',
      { class: 'sum' },
      el('i', { class: 'pearl on' }),
      `${total(state.pearls)}/${ALL.length * 3}`,
    ),
  );
  const zones = ZONES.map(({ name }, zone) => {
    const water = WATERS[zone] as (typeof WATERS)[number];
    const next = WATERS[zone + 1] ?? water;
    const levels = ALL.flatMap((l, i) => (l.zone === zone ? [{ ...l, i }] : []));
    const solved = levels.filter(({ i }) => state.pearls[i]).length;
    const cells = levels.map(({ i, index }) => {
      const got = state.pearls[i] ?? 0;
      const free = isOpen(state.pearls, i);
      const here = i === state.level;
      const button = el(
        'button',
        {
          class: `cell${got ? ' alive' : free ? ' free' : ''}${here ? ' here' : ''}`,
          label: `${name}, rạn ${index + 1}${got ? `, ${got} ngọc trai` : free ? '' : ', chưa mở'}`,
          style: `--coral:${water.corals[(index * 2 + zone) % water.corals.length]}`,
          disabled: !free,
          onclick: () => open(i),
        },
        el('b', {}, String(index + 1)),
        got > 0 && pearls(got),
      );
      return el('li', {}, button);
    });
    return el(
      'section',
      { class: 'zone', style: `--deep:${water.deep};--next:${next.deep}` },
      el(
        'div',
        { class: 'title' },
        el('h2', {}, name),
        el('p', {}, `${depthOf(zone, 0)} đến ${depthOf(zone, levels.length - 1)} m`),
        el('p', {}, `${solved}/${levels.length} rạn`),
      ),
      el('ol', {}, ...cells),
    );
  });
  return [head, ...zones];
}
