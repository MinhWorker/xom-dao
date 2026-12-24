import type { Flow } from '../server/game/current.js';

type Child = Node | string | null | false;

export interface Attrs {
  class?: string;
  label?: string;
  html?: string;
  disabled?: boolean;
  onclick?: () => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs.class) node.className = attrs.class;
  if (attrs.label) node.setAttribute('aria-label', attrs.label);
  if (attrs.html) node.innerHTML = attrs.html;
  if (tag === 'button') node.setAttribute('type', 'button');
  if (attrs.disabled) node.setAttribute('disabled', '');
  if (attrs.onclick) node.addEventListener('click', attrs.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}

/** The star lantern a finished level gives; `on` is whether it was earned. */
export const star = (on: boolean) =>
  el('i', {
    class: on ? 'star on' : 'star',
    html: '<svg viewBox="-13 -13 26 26" aria-hidden="true"><circle r="11.2"/><path d="M0-10.6 2.6-3.6 10.1-3.3 4.2 1.4 6.2 8.6 0 4.4-6.2 8.6-4.2 1.4-10.1-3.3-2.6-3.600z"/></svg>',
  });

export function stars(n: number, of = 3) {
  const row = el('span', { class: 'stars' });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${n} trên ${of} sao`);
  for (let i = 0; i < of; i++) row.append(star(i < n));
  return row;
}

const ICONS = {
  list: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  hint: 'M12 2a7 7 0 0 0-4 12.7V17h8v-2.300A7 7 0 0 0 12 2zM8.5 18.500h7V20h-7zM10 21h4v1.500h-4z',
  mix: 'M16 3l5 4-5 4V8.500h-1.800L7.5 18H3v-3h3L12.7 5.500H16zM3 5.500h4.500l2 2.9-1.8 2.600L6 8.500H3zM12.5 12.700l1.8 2.300H16v-2.500l5 4-5 4V18h-3.300l-2-2.800z',
  back: 'M15.5 3 6.5 12l9 9 2.3-2.300L11.1 12l6.7-6.700z',
  lock: 'M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.6 0h4.800V7.500a2.4 2.4 0 0 0-4.8 0z',
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-3 7h6v6H9z',
} as const;

export const icon = (id: keyof typeof ICONS) =>
  el('i', {
    class: id === 'coin' ? 'icon gold' : 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[id]}"/></svg>`,
  });

/** Arrows of each current, from `x y` to `x y` in a box of 24; on a turned board they turn with it. */
const ARROWS: Record<Flow, [number, number, number, number][]> = {
  still: [],
  left: [[20, 12, 4, 12]],
  right: [[4, 12, 20, 12]],
  up: [[12, 20, 12, 4]],
  down: [[12, 4, 12, 20]],
  zigzag: [
    [4, 7, 20, 7],
    [20, 17, 4, 17],
  ],
  weave: [
    [7, 4, 7, 20],
    [17, 20, 17, 4],
  ],
  apart: [
    [10.5, 12, 2, 12],
    [13.5, 12, 22, 12],
  ],
  together: [
    [2, 12, 10.5, 12],
    [22, 12, 13.5, 12],
  ],
  split: [
    [12, 10.5, 12, 2],
    [12, 13.5, 12, 22],
  ],
  gather: [
    [12, 2, 12, 10.5],
    [12, 22, 12, 13.5],
  ],
  whirl: [
    [5, 17, 5, 5],
    [7, 5, 19, 5],
    [19, 7, 19, 19],
    [17, 19, 5, 19],
  ],
};

export function flowIcon(flow: Flow, turned: boolean) {
  const lines = ARROWS[flow].map((ends) => {
    const [ax, ay, bx, by] = turned ? [ends[1], ends[0], ends[3], ends[2]] : ends;
    const a = Math.atan2(by - ay, bx - ax);
    const wing = (d: number) => `${bx - Math.cos(a + d) * 5.5} ${by - Math.sin(a + d) * 5.5}`;
    return `<path d="M${ax} ${ay}L${bx} ${by}M${wing(0.7)}L${bx} ${by}L${wing(-0.7)}"/>`;
  });
  return el('i', {
    class: 'arrows',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true">${lines.join('')}</svg>`,
  });
}

export const FLOW_NAMES: Record<Flow, string> = {
  still: 'Nước đứng',
  left: 'Một dòng',
  right: 'Một dòng',
  up: 'Một dòng',
  down: 'Một dòng',
  zigzag: 'Hai dòng ngược',
  weave: 'Hai dòng ngược',
  apart: 'Ra hai bờ',
  split: 'Ra hai bờ',
  together: 'Vào giữa',
  gather: 'Vào giữa',
  whirl: 'Nước xoáy',
};
