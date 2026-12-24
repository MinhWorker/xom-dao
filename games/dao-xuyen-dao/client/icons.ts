/** The icons of the pages, drawn by hand as SVG on a grid of 32, in the plate's flat inks. */
import { ARTIFACT_IDS, RELICS } from '../server/game/content.js';
import { beastPortrait } from './beasts.js';
import { mole, tool } from './figures.js';
import { type Ctx, canvas } from './paint.js';
import { thing } from './things.js';

const p = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const c = (x: number, y: number, r: number, fill = 'none', more = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const flat = 'stroke="none"';
const thin = 'stroke-width="1.2"';

const RED = '#e0453a';
const GOLD = '#ffc53d';
const CREAM = '#fff3d6';
const TEAL = '#2f9fd0';
const GREEN = '#6fae4c';
const STEEL = '#cdd6de';
const BROWN = '#a5552d';
const CLAY = '#d9824a';
const DARK = '#1d1420';

const DRAWN = {
  pace:
    p('M4 11h7M2 16h8M5 21h6', 'none') +
    p('M14 10c0-2 3-2 3 0 0-3 4-3 4 0 0-2 4-2 4 1 3-1 4 1 4 3v5c0 5-3 7-7 7s-8-2-8-7z', '#f2b184') +
    p('M17 10v5M21 10v5M25 11v4', 'none', thin),
  lamp:
    p('M12 7c0-5 8-5 8 0', 'none') +
    p('M11 10h10l2 13H9z', '#fff6c8') +
    p('M16 13c3 3 3 7 0 8-3-1-3-5 0-8z', '#ff8a2b', thin) +
    p('M10 7h12v3H10zM8 23h16v5H8z', RED),
  streak:
    p(
      'M17 3c1 5 8 7 8 15 0 6-4 11-9 11S7 25 7 19c0-4 2-6 4-9 1 3 2 4 3 4 2-3 1-7 3-11z',
      '#ff7a2a',
    ) + p('M16 16c1 3 4 4 4 7 0 3-2 5-4 5s-4-2-4-5c0-2 1-3 2-4 1 1 2 0 2-3z', GOLD, thin),
  price:
    p('M4 22c0-2 14-2 14 0v5c0 2-14 2-14 0z', GOLD) +
    p('M4 16c0-2 14-2 14 0v5c0 2-14 2-14 0z', GOLD) +
    p('M4 16c0 2 14 2 14 0', 'none') +
    p('M25 28V14h4l-6-9-6 9h4v0', GREEN) +
    p('M21 14v14h4', GREEN),
  bomb:
    p('M7 12h6v16H7zM13 12h6v16h-6zM19 12h6v16h-6z', RED) +
    p('M5 17h22v5H5z', CREAM) +
    p('M16 12c0-5 2-6 6-6', 'none') +
    p('M24 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z', GOLD, thin),
  blast:
    p('M16 2l3 7 7-4-3 8 7 3-7 3 3 8-7-4-3 7-3-7-7 4 3-8-7-3 7-3-3-8 7 4z', '#ff7a2a') +
    p('M16 10l2 4 4 2-4 2-2 4-2-4-4-2 4-2z', CREAM, thin),
  luck: p('M18 2L7 17h7l-3 13 14-18h-8z', GOLD) + p('M4 8l3 1M3 14h3M27 20l2 1M25 25l2 2', 'none'),
  claw:
    p('M5 28c-2-8 2-16 11-16s13 8 11 16z', '#6b4a4f') +
    p(
      'M7 14C5 9 6 5 8 3c1 4 4 6 4 10zM14 12c-1-5 0-8 2-10 2 2 3 5 2 10zM20 13c0-4 3-6 4-10 2 2 3 6 1 11z',
      CREAM,
    ),
  rope:
    p('M16 2v18', 'none') + p('M16 20c5 0 6 4 4 7s-8 3-9-1', 'none') + p('M9 8l7-6 7 6', 'none'),
  pick: p('M16 4v22M7 17l9 10 9-10', 'none', 'stroke-width="4"'),
  gem: p('M3 12l6-8h14l6 8-13 17z', '#4fe3e8') + p('M3 12h26M9 4l3 8 4 17 4-17 3-8', 'none', thin),
  rig:
    p('M9 29l5-18 5 18', 'none') +
    p('M4 9l22-3 2 5L6 14z', GOLD) +
    p('M24 5h5v9h-5z', RED) +
    p('M3 29h26', 'none') +
    c(8, 25, 3, '#6d6673'),
  box:
    p('M4 14h24v14H4z', CLAY) +
    p('M4 14c0-9 24-9 24 0', '#e8a070') +
    p('M13 12h6v7h-6z', GOLD) +
    c(16, 15, 1, DARK, flat),
  shut: p('M7 14h18v14H7z', STEEL) + p('M11 14V9c0-7 10-7 10 0v5', 'none') + p('M16 19v4', 'none'),
} as const;

/** The old things, by number, then the artifacts. */
const RELIC_ART: readonly string[] = [
  p('M10 28C5 22 5 8 13 4c6-2 10 3 10 9 0 5-3 6-3 10 0 5-6 8-10 5z', GOLD) +
    p('M9 14c4-4 9-4 13 0M14 5c-1 3 0 6 1 7', 'none', 'stroke="#e0453a" stroke-width="3"'),
  p('M11 2h10v28H11z', '#544f63') +
    c(16, 7, 2, RED, thin) +
    [12, 16, 20, 24].map((y) => c(14, y, 0.9, CREAM, flat) + c(18, y, 0.9, CREAM, flat)).join(''),
  p('M8 14c0-5 16-5 16 0 2 6 0 13-3 14H11c-3-1-5-8-3-14z', TEAL) +
    p('M23 15c7-3 6 9 0 8M12 10h8M16 10V7', 'none') +
    p('M8 17l-5-4', 'none') +
    p('M12 18c3 3 6 3 8 0', 'none', 'stroke="#fff3d6"'),
  p('M12 3h8v6c5 3 5 5 5 9v11H7V18c0-4 0-6 5-9z', '#9fdcc0') +
    p('M13 1h6v4h-6z', BROWN) +
    p('M11 17h10v8H11z', CREAM) +
    p('M13 20h6M13 22h4', 'none', thin),
  c(16, 6, 3) +
    p('M16 9v19M10 13h12M4 19c2 7 6 9 12 9s10-2 12-9l-5 2M4 19l5 2', 'none', 'stroke-width="3.2"') +
    p(
      'M16 9v19M10 13h12M4 19c2 7 6 9 12 9s10-2 12-9',
      'none',
      'stroke="#c26a3a" stroke-width="1.6"',
    ),
  p('M3 20C5 8 18 3 28 8c2 9-4 19-14 19C8 27 3 25 3 20z', '#f7c9a8') +
    p('M9 22c0-8 8-12 15-10M13 24c1-6 6-8 10-7', 'none', thin) +
    p('M26 9c-6 6-8 9-9 17', 'none'),
  p('M8 4c6-3 14-1 17 5 0 8-5 15-11 20 2-9-2-16-6-25z', CREAM) +
    p('M8 4c-3 2-3 5-1 8l4-1', '#c98a55') +
    p('M14 13c3 1 6 0 8-2', 'none', thin),
  p('M16 3c8 0 11 8 11 14s-5 12-11 12S5 23 5 17 8 3 16 3z', '#7b9a8c') +
    p('M6 13h20M5 18h22M8 23h16M13 9v19M19 9v19', 'none', thin) +
    c(11, 8, 1.4, DARK, flat) +
    c(21, 8, 1.4, DARK, flat),
  p('M16 3c7 0 11 11 11 16s-5 10-11 10S5 24 5 19 9 3 16 3z', '#cfdcc6') +
    c(12, 13, 2, '#7b9a8c', flat) +
    c(20, 18, 3, '#7b9a8c', flat) +
    c(13, 23, 2, '#7b9a8c', flat) +
    p('M18 6l-2 4 3 2', 'none', thin),
  p('M11 6c0-6 10-6 10 0', 'none') +
    p('M10 6h12l2 20H8z', '#736d85') +
    p('M12 11h8v9h-8z', '#fff6c8') +
    p('M7 26h18v4H7z', GOLD),
  p('M9 3h10v14c5 1 9 3 9 8v3H9z', '#544f63') +
    p('M9 6h10M9 24h19', 'none', `${thin} stroke="#ffc53d"`),
  p('M4 10h24l-4 12H8z', CLAY) +
    p('M8 10c2-6 14-6 16 0', DARK) +
    c(11, 25, 3, STEEL) +
    c(21, 25, 3, STEEL),
  p('M7 29V17c-4-6 0-13 7-13 6 0 10 3 11 9l-3 3v13z', '#3fae7f') +
    c(13, 11, 1.6, DARK, flat) +
    p('M17 14h7M9 5L6 2M16 4l1-3M10 22c3-2 6-2 9 0', 'none', thin),
  p('M28 4l-10 3 2 2L5 24l3 3L23 12l2 2z', '#c98a55') + p('M5 24l-3 1 5 5 1-3', RED),
  p('M6 6c6-3 14-3 20 0 1 12-3 20-10 24C9 26 5 18 6 6z', GOLD) +
    p('M9 13l5 1M18 14l5-1M12 22c3 2 5 2 8 0M16 14v5', 'none') +
    p('M12 5l4-4 4 4', RED),
  c(16, 9, 5, '#ff7ac2') +
    c(9, 15, 5, '#ff7ac2') +
    c(23, 15, 5, '#ff7ac2') +
    c(12, 23, 5, '#ff7ac2') +
    c(20, 23, 5, '#ff7ac2') +
    c(16, 17, 4, GOLD),
  p('M7 29C2 20 5 6 12 3c-2 8 2 12 8 10 5-1 8 3 5 8-3 6-12 9-18 8z', '#6c83d2') +
    p('M12 6l1 20M16 14v13M20 13l-1 13', 'none', `${thin} stroke="#e9f3ff"`),
  p('M16 28C3 19 3 5 11 5c3 0 5 3 5 5 0-2 2-5 5-5 8 0 8 14-5 23z', '#ff7ac2') +
    p('M7 11l9 4 9-4M16 15v13', 'none', thin),
  p('M16 3c7 0 11 11 11 16s-5 10-11 10S5 24 5 19 9 3 16 3z', RED) +
    p('M8 13l4 3 4-3 4 3 4-3M6 20l5 3 5-3 5 3 5-3', 'none', 'stroke="#ffc53d"'),
  p('M8 14h16c1 8-2 13-8 13S7 22 8 14z', '#6a2f3c') +
    p('M24 16c6-1 5 7-1 7M8 17l-5-4', 'none') +
    p('M10 14c1-3 11-3 12 0M16 11V9', 'none') +
    p('M12 6c-2-2 2-3 0-5M19 6c-2-2 2-3 0-5', 'none', 'stroke="#ff8a2b"'),
  p(
    'M5 8c5-5 11-2 11 3 0 6-7 6-7 11 0 6 12 7 18 1-3 1-8 0-8-3 0-4 7-5 7-12 0-6-6-8-10-5',
    '#ff7a2a',
  ) + c(8, 8, 1.4, DARK, flat),
];

const ARTIFACT_ART: Record<(typeof ARTIFACT_IDS)[number], string> = {
  trong:
    p('M6 8c0-6 20-6 20 0-1 6-3 9-1 19H7C9 17 7 14 6 8z', '#c98f3a') +
    p('M6 8c0 5 20 5 20 0', 'none') +
    c(16, 7, 2, '#fff3b0', thin) +
    p('M9 17h14M8 23h16', 'none', thin),
  mat:
    p('M2 16C8 5 24 5 30 16 24 27 8 27 2 16z', '#c8f25a') +
    c(16, 16, 7, GOLD) +
    p('M16 9c3 4 3 10 0 14-3-4-3-10 0-14z', DARK),
  lua:
    p('M7 30C8 14 14 5 26 2c1 11-4 20-15 22', '#ff7a2a') +
    p('M8 29C10 19 16 11 22 7M13 17l7 1M16 13l7-1', 'none', `${thin} stroke="#ffe27a"`),
  trung:
    p('M16 3c7 0 11 11 11 16s-5 10-11 10S5 24 5 19 9 3 16 3z', GOLD) +
    p('M11 12c1-3 3-5 5-5', 'none', 'stroke="#fff"'),
  giay:
    p('M8 10h9v8c5 1 11 2 11 7v3H8z', TEAL) +
    p('M8 14C2 14 1 9 2 6c2 3 5 2 6 3M8 19c-4 1-6-1-6-3', CREAM) +
    p('M8 25h20', 'none', thin),
  set:
    p('M13 14l4 4L6 30l-4-4z', BROWN) +
    p('M12 6l5-4 13 13-4 5z', '#6c83d2') +
    p('M27 2l-3 5h4l-3 5', 'none', 'stroke="#ffc53d"'),
  cat:
    p('M7 3h18M7 29h18', 'none', 'stroke-width="4"') +
    p('M9 4h14c0 6-5 8-5 12s5 6 5 12H9c0-6 5-8 5-12S9 10 9 4z', '#dff6ff') +
    p('M12 9h8c-1 3-4 4-4 7-1-3-3-4-4-7zM10 27c1-5 11-5 12 0z', GOLD, thin),
  chuong:
    p('M16 3c8 0 8 9 9 14l3 7H4l3-7c1-5 1-14 9-14z', GOLD) +
    c(16, 27, 3, CLAY) +
    p('M10 18h12', 'none', thin),
  mit:
    p('M16 5c7 0 10 6 10 12s-4 12-10 12S6 23 6 17 9 5 16 5z', '#c8a04a') +
    p(
      'M10 12l2 1M15 10l2 1M20 13l2 1M9 18l2 1M14 17l2 1M19 19l2 1M12 24l2 1M18 25l2 1',
      'none',
      thin,
    ) +
    p('M16 5c0-3 2-4 5-3', 'none') +
    p('M23 1l1 2 2 1-2 1-1 2-1-2-2-1 2-1z', '#ff7a2a', thin),
  neo:
    p('M16 9v19M10 13h12M4 19c2 7 6 9 12 9s10-2 12-9', 'none', 'stroke-width="6"') +
    p(
      'M16 9v19M10 13h12M4 19c2 7 6 9 12 9s10-2 12-9',
      'none',
      'stroke="#cdd6de" stroke-width="3"',
    ) +
    c(16, 6, 3.4, STEEL),
  sao:
    p('M29 3L14 13M30 11l-12 7M21 2l-9 7', 'none', 'stroke="#ff7a2a" stroke-width="2.6"') +
    p('M11 11l3 5 6 1-4 4 1 6-6-3-5 3 1-6-5-4 6-1z', GOLD),
};

export type IconId = keyof typeof DRAWN | `relic:${number}` | `artifact:${string}`;

export function icon(id: IconId): string {
  const [kind, which = ''] = id.split(':');
  const art =
    kind === 'relic'
      ? RELIC_ART[Number(which)]
      : kind === 'artifact'
        ? ARTIFACT_ART[which as keyof typeof ARTIFACT_ART]
        : DRAWN[id as keyof typeof DRAWN];
  return `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="${DARK}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${art ?? ''}</svg>`;
}

const pictures = new Map<string, string>();
function picture(key: string, paint: (ctx: Ctx) => void): string {
  let url = pictures.get(key);
  if (!url) {
    const [el, ctx] = canvas(96, 96);
    ctx.translate(48, 48);
    paint(ctx);
    url = el.toDataURL();
    pictures.set(key, url);
  }
  return url;
}

/** What is dug up, painted as it lies in the ground. */
export const thingPicture = (kind: number, layer: number) =>
  picture(`thing:${kind}:${layer}`, (ctx) => {
    ctx.scale(100, 100);
    thing(ctx, kind, layer, 5);
  });
export const toolPicture = (tier: number) =>
  picture(`tool:${tier}`, (ctx) => {
    ctx.rotate(-0.7);
    ctx.scale(88, 88);
    ctx.translate(tier < 3 ? -0.17 : -0.24, 0);
    tool(ctx, tier);
  });
export const beastPicture = (kind: number) =>
  picture(`beast:${kind}`, (ctx) => {
    ctx.scale(88, 88);
    beastPortrait(ctx, kind);
  });
export const molePicture = () =>
  picture('mole', (ctx) => {
    ctx.scale(104, 104);
    mole(ctx, true, [0, 0], 0, false);
  });

if (RELIC_ART.length !== RELICS.length) throw new Error('A relic has no picture');
