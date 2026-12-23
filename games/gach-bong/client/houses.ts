/** The houses' looks: the tiles of each and its front. */
import type { Colour } from '../server/game/level.js';
import type { DyeId, PatternId } from './art.js';

export interface Look {
  /** The tile of each colour of number. */
  tiles: [pattern: PatternId, dye: DyeId][];
  front: string;
}

const rect = (x: number, y: number, w: number, h: number, fill: string, more = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const path = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;

/** A window of two slatted shutters, or a door when it is tall. */
function shutters(x: number, y: number, w: number, h: number, wood: string, dark: string) {
  const half = (w - 3) / 2;
  const leaf = (at: number) => {
    let slats = '';
    for (let v = y + 5; v < y + h - 4; v += 4) slats += `M${at + 3} ${v}h${half - 6}`;
    return `${rect(at, y + 1, half, h - 2, wood)}<path d="${slats}" stroke="${dark}" stroke-width="1.6"/>`;
  };
  return rect(x, y, w, h, dark) + leaf(x + 1) + leaf(x + 2 + half);
}

/** A striped awning over a shop. */
function awning(x: number, y: number, w: number, a: string, b: string) {
  const n = Math.round(w / 12);
  const s = w / n;
  let out = '';
  for (let i = 0; i < n; i++) {
    const l = x + i * s;
    out += path(
      `M${l + 3} ${y}h${s}l${((i + 1) / n - 0.5) * 8 - 3} 15a${s / 2} 5 0 0 1 ${-s} 0z`,
      i % 2 ? b : a,
    );
  }
  return out;
}

/** Roof tiles seen from the front. */
function roof(x: number, y: number, w: number, h: number, fill: string, dark: string) {
  let rows = '';
  for (let v = y + 7; v < y + h; v += 7) rows += `M${x} ${v}h${w}`;
  return (
    path(`M${x + 12} ${y}h${w - 24}l16 ${h}h${-w - 8}z`, fill) +
    `<path d="${rows}" stroke="${dark}" stroke-width="1.4" opacity=".6"/>`
  );
}

const ground = rect(0, 124, 200, 6, '#6b5640');
const svg = (body: string) =>
  `<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${body}${ground}</svg>`;

const palm = (x: number, y: number) =>
  path(`M${x - 8} ${y}h16l-3 14h-10z`, '#b05a35') +
  path(
    `M${x} ${y}q-3-20-17-22 12-2 17 10-3-20-11-27 14 4 13 24 2-18 13-22-6 9-8 24 6-10 16-9-14 4-17 22z`,
    '#2d6e42',
  );

export const LOOKS: Look[] = [
  {
    tiles: [['bong', 'la']],
    front: svg(
      rect(30, 58, 140, 66, '#f0d9a0') +
        roof(26, 30, 148, 30, '#b4502f', '#7d2f1a') +
        rect(38, 60, 6, 64, '#8d5a33') +
        rect(156, 60, 6, 64, '#8d5a33') +
        rect(97, 60, 6, 64, '#8d5a33') +
        shutters(56, 72, 30, 52, '#8a5a34', '#4f2f18') +
        shutters(114, 74, 30, 26, '#8a5a34', '#4f2f18') +
        rect(30, 112, 26, 12, '#c98f56') +
        palm(182, 110),
    ),
  },
  {
    tiles: [['sao', 'son']],
    front: svg(
      rect(44, 20, 112, 104, '#7fb3a2') +
        rect(40, 14, 120, 8, '#e9e0c8') +
        shutters(58, 30, 24, 28, '#f1e6cc', '#b7a47d') +
        shutters(118, 30, 24, 28, '#f1e6cc', '#b7a47d') +
        rect(50, 82, 100, 42, '#3b2a20') +
        awning(44, 66, 112, '#c8452e', '#f6ead0') +
        rect(60, 104, 26, 3, '#d8b483') +
        rect(71, 106, 3, 18, '#d8b483') +
        rect(112, 104, 26, 3, '#d8b483') +
        rect(123, 106, 3, 18, '#d8b483') +
        path('M66 98h10v6h-10zM118 98h10v6h-10z', '#f6ead0') +
        path('M92 92h16l-3 12h-10zM98 88h4v4h-4z', '#c9a24a'),
    ),
  },
  {
    tiles: [
      ['khe', 'son'],
      ['vong', 'cham'],
    ],
    front: svg(
      rect(52, 10, 96, 114, '#e7a7a0') +
        path('M48 14h104l-6-8h-92z', '#f5e9d2') +
        shutters(84, 20, 32, 32, '#2f6d68', '#1a4340') +
        rect(78, 52, 44, 5, '#f5e9d2') +
        rect(56, 62, 88, 14, '#7c2b45') +
        `<path d="M64 69h72" stroke="#f3cf73" stroke-width="3" stroke-dasharray="9 5"/>` +
        rect(56, 80, 54, 44, '#f8efda') +
        path('M76 90q7-6 14 0l-2 10 7 20h-24l7-20z', '#b8432c') +
        path('M81 85h4v5h-4z', '#7c5a3a') +
        shutters(114, 80, 28, 44, '#2f6d68', '#1a4340'),
    ),
  },
  {
    tiles: [
      ['gio', 'la'],
      ['thoi', 'nghe'],
    ],
    front: svg(
      rect(34, 50, 132, 74, '#8f4a33') +
        roof(30, 26, 140, 26, '#5b6b60', '#35433b') +
        rect(58, 56, 84, 14, '#2a1a14') +
        `<path d="M66 63h68" stroke="#e7b84a" stroke-width="4" stroke-dasharray="7 6"/>` +
        rect(44, 76, 112, 48, '#4b2a1b') +
        [0, 1, 2]
          .flatMap((r) =>
            [0, 1, 2, 3, 4, 5, 6, 7].map((c) => rect(48 + c * 13.2, 80 + r * 9, 11, 7, '#b97c46')),
          )
          .join('') +
        rect(44, 108, 112, 16, '#6b3d25') +
        path('M36 76a5 6 0 1 1 .1 0zM164 76a5 6 0 1 1 .1 0z', '#d5402b'),
    ),
  },
  {
    tiles: [
      ['thoi', 'cham'],
      ['bong', 'son'],
    ],
    front: svg(
      rect(24, 4, 152, 120, '#d9c9a2') +
        [0, 1, 2]
          .map(
            (r) =>
              rect(24, 36 + r * 32, 152, 5, '#b39b6c') +
              [0, 1, 2, 3]
                .map(
                  (c) =>
                    shutters(33 + c * 36, 12 + r * 32, 26, 21, '#4e8a94', '#2a535b') +
                    (chance4(r, c)
                      ? path(`M${35 + c * 36} ${34 + r * 32}h9v-7h-9z`, '#c8452e')
                      : ''),
                )
                .join(''),
          )
          .join('') +
        rect(88, 102, 24, 22, '#4b3a2a'),
    ),
  },
  {
    tiles: [
      ['canh', 'son'],
      ['khe', 'cham'],
      ['sao', 'nghe'],
    ],
    front: svg(
      path('M20 46h160l-14-26h-132z', '#6d5b56') +
        path('M84 24h32v-10l-16-10-16 10z', '#efc55c') +
        path('M95 24v-7a5 5 0 0 1 10 0v7z', '#3c4a4a') +
        rect(24, 46, 152, 78, '#efc55c') +
        rect(20, 44, 160, 5, '#fbefcf') +
        rect(22, 82, 156, 4, '#fbefcf') +
        [34, 64, 118, 148]
          .map(
            (x) =>
              shutters(x, 54, 18, 26, '#3c7560', '#1f4538') +
              shutters(x, 92, 18, 32, '#3c7560', '#1f4538'),
          )
          .join('') +
        path('M88 124v-22a12 12 0 0 1 24 0v22z', '#3b2a20') +
        path('M88 80v-14a12 12 0 0 1 24 0v14z', '#3c7560') +
        path('M176 124q-8-40-2-70 6 12 2 26 8-8 10-2-10 6-6 46z', '#4f7a3c'),
    ),
  },
];

function chance4(r: number, c: number) {
  return (r * 5 + c * 3) % 4 === 1;
}

export const lookOf = (house: number, colour: Colour) =>
  (LOOKS[house]?.tiles[colour] ?? ['bong', 'la']) as Look['tiles'][number];
