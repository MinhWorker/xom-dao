/** Line pictures for the labels on the workbench, on a 24-unit grid. */
import type { RelicId, UpgradeId } from '../server/game/content.js';
import { el } from './dom.js';

/** Rays from the middle, from `a` to `b` out. */
const rays = (n: number, a: number, b: number, from = 0) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((i + from) / n) * Math.PI * 2 - Math.PI / 2;
    const at = (r: number) =>
      `${(12 + Math.cos(t) * r).toFixed(1)} ${(12 + Math.sin(t) * r).toFixed(1)}`;
    return `M${at(a)}L${at(b)}`;
  }).join('');
const dot = (x: number, y: number, r = 0.4) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
const ball = (x: number, y: number, r: number) => dot(x, y, r);

const PATHS = {
  // Kinds of shell.
  cuc: rays(8, 3, 9),
  lieu: 'M12 5v15M12 5C8 5 6 9 5.5 18M12 5c4 0 6 4 6.5 13M12 5C10 6 9 11 8.8 20M12 5c2 1 3 6 3.2 15',
  thang: 'M5 19 17 7M17 7l-5 .8M17 7l-.8 5M4 11l7-6M13 20l6-7',
  lach: `${rays(6, 2, 5)}${rays(6, 8, 8.2)}${rays(6, 9.5, 10.5, 0.25)}${rays(6, 9.5, 10.5, -0.25)}`,
  dai: `${ball(12, 12, 9)}${ball(12, 12, 4.5)}`,
  // Upgrades.
  phao: `${ball(8, 9, 3)}${ball(16.5, 7.5, 3)}${ball(13, 16.5, 3)}M8 6l1-2M16.5 4.5l1-2M13 13.5l1-2`,
  day: `${[
    [5, 6],
    [12, 5],
    [19, 7],
    [8, 12],
    [16, 13],
    [5, 18],
    [12, 19],
    [19, 19],
  ]
    .map(([x = 0, y = 0]) => ball(x, y, 1.6))
    .join('')}`,
  xau: `M3 6c4 9 14 9 18 0${ball(4.5, 10, 2)}${ball(9.5, 14, 2)}${ball(15, 14, 2)}${ball(19.6, 10, 2)}`,
  kep: `${ball(9, 13, 5.5)}${ball(15, 11, 5.5)}M15 5.5l1.5-3`,
  xa: `${rays(4, 2, 9)}M12 3l-2 2M12 3l2 2M21 12l-2-2M21 12l-2 2M12 21l-2-2M12 21l2-2M3 12l2-2M3 12l2 2`,
  tia: `${rays(12, 4, 9.5)}`,
  to: 'M4 20 11 13M9 20l5-9M4 15l9-5M12 12l7-8-3 9z',
  phoi: `${ball(8.5, 12, 5.5)}${ball(15.5, 12, 5.5)}M12 9v6`,
  kheo: 'M4 20l9-9M13 11l4-7 3 3-7 4M5 5l3 3M4 9h3M9 4v3',
  dau: 'M8 21h8M9 21l1.5-8h3l1.5 8M12 10V3M8.5 6 12 3l3.5 3',
  moi: 'M6 20 14 10M14 10c-2-3 1-4 1-7 3 2 4 4 3 6-.6 1.3-2.5 2-4 1z',
  'moi-to': 'M4 21l6-8M10 13c-4-5 2-6 2-11 6 4 8 8 5 11-1.8 1.8-5 1.8-7 0z',
  thuong: `${ball(12, 12, 8.5)}M12 7v10M15 9c-1-1.5-6-1.5-6 .8 0 2.8 6 1.4 6 4.2 0 2.5-5 2.5-6.2.6`,
  'vo-tay':
    'M8 13 5.5 9.5M8 13l5-6M10 15l5.5-6M12 17l5-5M8 13c-2 3 0 8 4 8 3 0 5-3 6-7M9 3l.5 2M14 2.5l-.5 2M4 5l1.5 1.5',
  vang: 'M12 3l2.6 5.8 6.2.6-4.7 4.2 1.4 6.2L12 16.5l-5.5 3.3 1.4-6.2L3.2 9.4l6.2-.6z',
  say: 'M12 3c-4 5-5.5 7.5-5.5 11a5.5 5.5 0 0 0 11 0C17.5 10.5 16 8 12 3zM4 4l16 17',
  // Secrets.
  gio: 'M3 9h10c4 0 4-5 .8-5M3 13h15c4 0 4 6 .5 5.5M3 17h8',
  vong: `${ball(12, 12, 2)}M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4.5a11 11 0 0 0 0 15M20 4.5a11 11 0 0 1 0 15`,
  'mo-hang': 'M4 9h16l-1.5-5h-13zM5 9v11h14V9M10 20v-6h4v6',
  hoi: 'M4 20 15 9M15 9c-1-2 0-3 1-5 2 2 3 4 2 5s-2 1-3 0M8 20h12',
  'day-dai': 'M3 5c0 8 6 2 6 9s6 1 6 6M19 4v16M16.5 6.5 19 4l2.5 2.5M16.5 17.5 19 20l2.5-2.5',
  'khan-dai': 'M3 20h18M3 20v-4h6v-4h6V8h6v12M6 13.5v-1M12 9.5v-1M18 5.5v-1',
  'dem-dai': `${ball(12, 12, 9)}M12 7v5l4 2`,
  'tan-lua': 'M7 4c0 6 3 8 3 15M13 3c0 5 3 7 3 12M4 12c0 3 1 4 1 7M10 21v.5M16 18v.5',
  'cuc-kep': `${rays(8, 2, 5)}${rays(16, 7, 10)}`,
  'troi-kho': `${ball(12, 12, 4)}${rays(8, 6.5, 9.5)}`,
  // Everything else.
  book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  close: 'M6 6l12 12M18 6 6 18',
} as const satisfies Record<UpgradeId | RelicId | string, string>;

export type IconId = keyof typeof PATHS;

export const icon = (id: IconId) =>
  el('i', {
    class: 'icon',
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[id]}"/></svg>`,
  });
