/** The bread and all that goes in it, drawn in code. */
import { FILL_IDS, type FillId } from '../server/game/content.js';
import { fillsOf } from '../server/game/sandwich.js';
import { at, box, type Ctx, canvasOf, line, noise, oval, path, poly, stroke } from './paint.js';

type Piece = (ctx: Ctx, seed: number) => void;

/** A slice of rolled meat: rind, meat and what is in it. */
const slice = (ctx: Ctx, rind: string, meat: string, light: string) => {
  oval(ctx, rind, 0, 1, 27, 25);
  oval(ctx, meat, 0, 0, 23.5, 21.5);
  ctx.save();
  ctx.globalAlpha = 0.55;
  oval(ctx, light, -6, -7, 13, 9, -0.4);
  ctx.restore();
};

/** One piece of each filling, about 60 across with its middle at the origin. */
const PIECES: Record<FillId, Piece> = {
  bo: (ctx, s) => {
    path(
      ctx,
      '#e9b92f',
      'M-29 6C-24 -16 -8 -8 2 -17C14 -25 31 -10 28 4C26 19 9 12 -2 19C-14 25 -31 20 -29 6Z',
    );
    path(
      ctx,
      '#ffdf6b',
      'M-24 3C-20 -12 -7 -5 2 -13C12 -20 26 -9 23 1C20 12 8 7 -3 12C-13 17 -26 13 -24 3Z',
    );
    stroke(ctx, '#fff3b0', 3, s % 2 ? 'M-13 0C-6 -6 4 -3 12 -10' : 'M-12 4C-4 -3 6 0 15 -6');
  },
  'dua-leo': (ctx, s) => {
    oval(ctx, '#2f7d3a', 0, 0, 25);
    oval(ctx, '#d9f0a8', 0, -0.5, 21.5);
    oval(ctx, '#bfe389', 0, 0, 13);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + s;
      oval(ctx, '#f6fbdc', Math.cos(a) * 8.5, Math.sin(a) * 8.5, 4, 2, a);
    }
  },
  pate: (ctx, s) => {
    path(
      ctx,
      '#7a4327',
      'M-30 4C-27 -17 -12 -13 -2 -18C10 -23 30 -14 29 2C28 18 11 15 0 20C-12 24 -32 20 -30 4Z',
    );
    path(
      ctx,
      '#a8653c',
      'M-25 2C-22 -13 -10 -9 -1 -14C10 -18 25 -11 24 0C23 11 10 9 0 13C-10 17 -27 14 -25 2Z',
    );
    for (let i = 0; i < 9; i++)
      oval(ctx, i % 2 ? '#cf9160' : '#6b3a20', noise(s, i) * 40 - 20, noise(i, s) * 20 - 11, 1.9);
  },
  ot: (ctx, s) => {
    for (let i = 0; i < 3; i++)
      at(
        ctx,
        [-15, 3, 17][i] as number,
        [6, -10, 9][i] as number,
        () => {
          oval(ctx, '#c81f1f', 0, 0, 12.5, 11);
          oval(ctx, '#ffd9b8', 0, 0, 7.5, 6.2);
          for (let k = 0; k < 4; k++)
            oval(ctx, '#f2b04a', Math.cos(k * 1.57 + s) * 3.8, Math.sin(k * 1.57 + s) * 3, 1.7);
        },
        1,
        i,
      );
  },
  trung: (ctx) => {
    path(
      ctx,
      '#e8dcc4',
      'M-30 5C-33 -13 -14 -14 -7 -21C3 -28 17 -20 23 -12C34 -6 32 14 20 17C10 26 -8 22 -14 20C-24 21 -29 14 -30 5Z',
    );
    path(
      ctx,
      '#fffaf0',
      'M-28 3C-30 -12 -13 -13 -6 -19C3 -25 15 -18 21 -11C31 -5 29 11 18 14C9 22 -7 18 -13 17C-22 17 -27 11 -28 3Z',
    );
    oval(ctx, '#f08a12', 1, 1, 12.5, 11.5);
    oval(ctx, '#ffab2e', 0, -0.5, 11, 10);
    oval(ctx, '#ffe0a0', -4, -4, 3.6, 2.4, -0.5);
  },
  'cha-lua': (ctx) => slice(ctx, '#c9a184', '#f6d9c4', '#fff1e4'),
  'do-chua': (ctx, s) => {
    for (let i = 0; i < 12; i++) {
      const a = noise(s, i) * 3.14;
      const x = noise(i, s) * 36 - 18;
      const y = noise(i + 9, s) * 20 - 10;
      const dx = Math.cos(a) * 15;
      const dy = Math.sin(a) * 8;
      const orange = i % 2 === 0;
      line(ctx, orange ? '#d9661a' : '#d8d6c4', 5.4, x - dx, y - dy + 1, x + dx, y + dy + 1);
      line(ctx, orange ? '#ff9a3d' : '#fdfcf0', 3.6, x - dx, y - dy, x + dx, y + dy);
    }
  },
  'sua-dac': (ctx) => {
    path(
      ctx,
      '#d9c08c',
      'M-30 3C-27 -9 -17 -5 -9 -12C1 -19 8 -8 17 -12C28 -15 33 0 26 8C18 17 9 9 1 15C-9 21 -14 10 -22 13C-30 15 -32 9 -30 3Z',
    );
    path(
      ctx,
      '#fff6dd',
      'M-27 1C-24 -8 -16 -5 -8 -11C1 -16 8 -7 16 -10C25 -12 29 -1 23 5C16 12 8 6 0 11C-9 16 -14 6 -21 9C-27 11 -29 6 -27 1Z',
    );
    stroke(ctx, '#fff', 3, 'M-16 -1C-10 -5 -4 -6 2 -8');
  },
  ngo: (ctx, s) => {
    for (let i = 0; i < 3; i++)
      at(
        ctx,
        i * 14 - 15,
        8 - (i % 2) * 7,
        () => {
          stroke(ctx, '#4f8f35', 2.6, 'M0 8L2 -7');
          for (const [x, y] of [
            [-6, -8],
            [3, -14],
            [10, -6],
          ] as const) {
            oval(ctx, '#3b8a34', x, y, 7, 5.6, x * 0.1);
            oval(ctx, '#72bf4f', x - 1, y - 1.4, 4.4, 3, x * 0.1);
          }
        },
        1,
        noise(s, i) - 0.5,
      );
  },
  'cha-bong': (ctx, s) => {
    oval(ctx, '#b97a35', 0, 4, 28, 15);
    for (let i = 0; i < 34; i++) {
      const x = noise(s, i) * 48 - 24;
      const y = noise(i, s) * 22 - 12;
      const a = noise(i, s + 3) * 6.283;
      stroke(
        ctx,
        ['#e9b566', '#f6d08a', '#c98a40'][i % 3] as string,
        2.2,
        `M${x} ${y}q${Math.cos(a) * 7} ${Math.sin(a) * 6} ${Math.cos(a + 1) * 11} ${Math.sin(a + 1) * 6}`,
      );
    }
  },
  'xiu-mai': (ctx) => {
    for (const [x, y] of [
      [-14, 1],
      [14, 3],
    ] as const) {
      oval(ctx, '#7c3420', x, y + 2, 16.5, 16);
      oval(ctx, '#b4573a', x, y, 15.5, 14.5);
      oval(ctx, '#d98560', x - 4, y - 5, 7.5, 5, -0.4);
      oval(ctx, '#f7c9a6', x - 6, y - 7, 2.6, 1.7, -0.4);
      oval(ctx, '#4f9440', x + 6, y - 4, 2.4, 1.6);
      oval(ctx, '#8a3f28', x + 4, y + 6, 2, 1.6);
    }
  },
  'ca-moi': (ctx) => {
    for (const y of [-9, 9])
      at(ctx, 0, y, () => {
        path(ctx, '#5d7288', 'M-27 0C-18 -11 8 -11 19 -1L30 -8L28 1L30 9L19 3C8 11 -18 10 -27 0Z');
        path(ctx, '#a9bccb', 'M-24 1C-16 9 8 9 18 2C6 5 -12 5 -24 1Z');
        stroke(ctx, '#d4e1ea', 2, 'M-14 -4C-6 -7 4 -7 11 -4');
        oval(ctx, '#1f2a35', -19, -1.5, 1.9);
      });
  },
  'thit-nguoi': (ctx) => {
    path(
      ctx,
      '#a5394a',
      'M-28 5C-30 -16 -10 -23 6 -20C24 -18 31 -4 27 9C22 22 -2 23 -14 19C-23 17 -27 13 -28 5Z',
    );
    path(
      ctx,
      '#e47a83',
      'M-24 4C-26 -13 -9 -19 5 -16C20 -15 26 -3 23 7C19 18 -2 19 -12 15C-20 13 -23 10 -24 4Z',
    );
    stroke(ctx, '#ffd3cf', 4, 'M-15 5C-8 -9 6 -10 15 -3');
    stroke(ctx, '#ffd3cf', 2.6, 'M-6 11C2 4 10 5 16 7');
  },
  'dau-hu': (ctx) => {
    for (const [x, y] of [
      [-13, 3],
      [14, -1],
    ] as const)
      at(
        ctx,
        x,
        y,
        () => {
          box(ctx, '#b06a1e', -13, -11, 27, 25, 5);
          box(ctx, '#e8a33a', -13, -13, 26, 22, 5);
          box(ctx, '#f7cd78', -9, -10, 15, 8, 4);
          oval(ctx, '#c77f28', 6, 3, 3, 2);
          oval(ctx, '#c77f28', -5, 5, 2, 1.6);
        },
        1,
        x * 0.012,
      );
  },
  'pho-mai': (ctx) => {
    poly(ctx, '#d98e12', -29, 9, 0, -17, 30, 6, 2, 22);
    poly(ctx, '#ffc83a', -29, 5, 0, -21, 30, 2, 2, 17);
    oval(ctx, '#e8a41e', -6, 0, 5, 3.2);
    oval(ctx, '#e8a41e', 10, 2, 4, 2.6);
    oval(ctx, '#e8a41e', 1, -11, 3, 2);
    poly(ctx, '#ffe389', -20, 2, 0, -17, 5, -13, -13, 5);
  },
  nam: (ctx) => {
    for (const [x, y, t] of [
      [-13, 2, -0.3],
      [13, 0, 0.35],
    ] as const)
      at(
        ctx,
        x,
        y,
        () => {
          box(ctx, '#e7d3b4', -5, -3, 10, 20, 4);
          path(ctx, '#8b5a36', 'M-17 1C-17 -20 17 -20 17 1C12 6 -12 6 -17 1Z');
          path(ctx, '#b98153', 'M-13 -3C-11 -16 6 -17 11 -9C4 -11 -6 -9 -13 -3Z');
        },
        1,
        t,
      );
  },
  'thit-nuong': (ctx) => {
    path(
      ctx,
      '#5c2410',
      'M-29 7C-31 -9 -13 -11 -5 -17C8 -23 29 -17 29 -3C30 13 12 13 3 19C-9 25 -28 20 -29 7Z',
    );
    path(
      ctx,
      '#a84d22',
      'M-25 4C-26 -8 -11 -9 -4 -14C8 -19 24 -14 24 -3C25 8 10 9 2 14C-9 19 -24 15 -25 4Z',
    );
    for (const x of [-14, -1, 12]) line(ctx, '#4a1b0b', 3.4, x - 3, 9, x + 5, -11);
    for (const [x, y] of [
      [-8, 0],
      [6, 3],
      [17, -5],
    ] as const)
      oval(ctx, '#fff0c4', x, y, 2, 1.3, x);
  },
  chuoi: (ctx) => {
    for (const [x, y] of [
      [-16, 4],
      [2, -6],
      [18, 6],
    ] as const) {
      oval(ctx, '#d6a93a', x, y + 1.5, 13, 12);
      oval(ctx, '#fff0b8', x, y, 12, 11);
      oval(ctx, '#f0d78a', x, y, 6, 5.5);
      for (let i = 0; i < 3; i++)
        oval(ctx, '#7c5a22', x + Math.cos(i * 2.1) * 2.6, y + Math.sin(i * 2.1) * 2.4, 1.1);
    }
  },
  'cha-ca': (ctx) => {
    path(
      ctx,
      '#b4691c',
      'M-29 4C-30 -13 -14 -20 2 -19C20 -19 31 -9 28 5C26 19 6 21 -6 19C-20 18 -28 14 -29 4Z',
    );
    path(
      ctx,
      '#f0ae45',
      'M-26 1C-26 -13 -12 -18 2 -17C17 -17 27 -8 25 3C23 14 6 16 -5 15C-18 14 -25 10 -26 1Z',
    );
    for (const [x, y] of [
      [-12, -5],
      [1, 2],
      [13, -5],
      [-4, -11],
      [9, 8],
      [-14, 7],
    ] as const)
      oval(ctx, x % 2 ? '#5f9a3b' : '#d98326', x, y, 2.8, 2);
  },
  'heo-quay': (ctx) => {
    for (const x of [-15, 14])
      at(ctx, x, 0, () => {
        box(ctx, '#c97b63', -13, -6, 26, 22, 3);
        box(ctx, '#f6d8c2', -13, -4, 26, 8, 0);
        box(ctx, '#d98f77', -13, 5, 26, 5, 0);
        box(ctx, '#a34a12', -14, -16, 28, 13, 4);
        for (let i = 0; i < 5; i++) oval(ctx, '#ef9a2e', i * 5.4 - 11, -11 + (i % 2) * 3, 3.2, 2.6);
      });
  },
  'sa-te': (ctx, s) => {
    path(
      ctx,
      '#8d1408',
      'M-29 4C-27 -13 -13 -9 -4 -16C8 -23 28 -13 28 1C28 16 12 13 2 19C-10 23 -31 17 -29 4Z',
    );
    path(
      ctx,
      '#d6361a',
      'M-23 2C-21 -9 -11 -6 -3 -11C7 -17 22 -10 22 0C22 10 10 8 1 13C-9 16 -25 12 -23 2Z',
    );
    for (let i = 0; i < 12; i++)
      oval(
        ctx,
        i % 3 ? '#ffb13d' : '#6f0d05',
        noise(s, i) * 38 - 19,
        noise(i, s) * 18 - 9,
        2.2,
        1.4,
      );
  },
  'bo-kho': (ctx) => {
    oval(ctx, '#a83c12', 0, 5, 29, 15);
    for (const [x, y, t] of [
      [-13, -3, 0.2],
      [11, -5, -0.3],
      [2, 6, 0.5],
    ] as const)
      at(
        ctx,
        x,
        y,
        () => {
          box(ctx, '#5a2413', -11, -8, 22, 18, 6);
          box(ctx, '#8d432a', -11, -10, 21, 15, 6);
          stroke(ctx, '#b96a4a', 2, 'M-6 -5H5M-5 0H3');
        },
        1,
        t,
      );
    oval(ctx, '#ff9b2f', -21, 9, 6, 4.4);
    oval(ctx, '#ff9b2f', 20, 9, 6, 4.4);
  },
  tom: (ctx) => {
    for (const x of [-14, 14])
      at(ctx, x, 0, () => {
        stroke(ctx, '#c9581c', 14, 'M8 -9C-3 -14 -12 -3 -7 6C-4 12 3 12 6 9');
        stroke(ctx, '#ff9a55', 10, 'M8 -9C-3 -14 -12 -3 -7 6C-4 12 3 12 6 9');
        stroke(ctx, '#ffd9b5', 2.4, 'M2 -14L-1 -7M-10 -7L-3 -4M-12 3L-4 2');
        poly(ctx, '#d6361a', 6, 8, 15, 3, 16, 10, 13, 16);
      });
  },
  'trung-muoi': (ctx) => {
    for (const [x, y] of [
      [-14, 3],
      [14, 0],
    ] as const) {
      oval(ctx, '#e8e2d2', x, y + 1, 15.5, 14);
      oval(ctx, '#fffdf4', x, y, 14.5, 13);
      oval(ctx, '#cf5a08', x, y, 9.5, 8.6);
      oval(ctx, '#f07d14', x, y - 0.6, 8, 7);
      oval(ctx, '#ffc070', x - 3, y - 3, 2.4, 1.6);
    }
  },
  'rong-bien': (ctx) => {
    path(
      ctx,
      '#12352b',
      'M-30 -8L-18 -14L-6 -9L7 -15L19 -9L30 -13L29 11L18 16L6 11L-7 17L-19 11L-29 15Z',
    );
    path(ctx, '#1f5a45', 'M-26 -5L-17 -10L-6 -5L7 -11L18 -5L26 -8L25 2L17 6L6 1L-7 7L-18 1L-26 5Z');
    stroke(ctx, '#4a8d6c', 1.8, 'M-20 -3L-8 1M6 -5L18 -1M-14 9L-4 5');
  },
  kem: (ctx) => {
    for (const [x, c, d] of [
      [-13, '#fdf6e6', '#d8c8a4'],
      [13, '#f7b6c4', '#cf7f93'],
    ] as const) {
      oval(ctx, d, x, 3, 16, 14.5);
      oval(ctx, c, x, 0, 15.5, 14);
      oval(ctx, '#fff', x - 5, -6, 4.5, 2.8, -0.4);
      path(ctx, d, `M${x - 15} 6q4 8 8 1q3 9 8 1q3 8 7 1q4 5 6 -3q-14 7 -29 0Z`);
    }
    oval(ctx, '#7a3a1c', 2, -12, 2.6, 1.4, 0.6);
  },
  'ca-phe': (ctx) => {
    path(
      ctx,
      '#2a140b',
      'M-29 4C-27 -13 -13 -9 -4 -16C8 -23 28 -13 28 1C28 16 12 13 2 19C-10 23 -31 17 -29 4Z',
    );
    path(
      ctx,
      '#4f2a17',
      'M-23 1C-21 -9 -11 -6 -3 -11C7 -17 22 -10 22 -1C22 8 10 6 1 11C-9 14 -25 11 -23 1Z',
    );
    for (const [x, y, t] of [
      [-10, 1, 0.5],
      [8, -4, -0.6],
    ] as const)
      at(
        ctx,
        x,
        y,
        () => {
          oval(ctx, '#8a5230', 0, 0, 8.5, 6);
          stroke(ctx, '#2a140b', 2, 'M-7 0C-3 -3 3 3 7 0');
        },
        1,
        t,
      );
  },
  'sau-rieng': (ctx) => {
    poly(
      ctx,
      '#6d8a2c',
      -31,
      10,
      -27,
      -3,
      -30,
      -12,
      -18,
      -14,
      -14,
      -24,
      -3,
      -19,
      5,
      -27,
      12,
      -18,
      24,
      -20,
      24,
      -9,
      32,
      -3,
      27,
      7,
      30,
      16,
      14,
      17,
      0,
      22,
      -14,
      19,
    );
    for (const [x, y, t] of [
      [-13, 2, -0.25],
      [14, 0, 0.3],
    ] as const)
      at(
        ctx,
        x,
        y,
        () => {
          path(ctx, '#c79a24', 'M-14 5C-19 -10 -6 -19 4 -17C17 -14 18 6 10 14C2 20 -11 16 -14 5Z');
          path(ctx, '#ffe582', 'M-11 3C-15 -9 -5 -16 4 -14C14 -11 15 4 8 10C1 16 -9 13 -11 3Z');
          stroke(ctx, '#fff6c9', 3, 'M-5 -4C-2 -10 3 -11 7 -9');
        },
        1,
        t,
      );
  },
};

/** Fillings that lie as one smear along the whole bread. */
const SMEARS: Partial<Record<FillId, [dark: string, light: string]>> = {
  bo: ['#e9b92f', '#ffdf6b'],
  pate: ['#7a4327', '#a8653c'],
  'sua-dac': ['#d9c08c', '#fff6dd'],
  'sa-te': ['#8d1408', '#d6361a'],
  'ca-phe': ['#2a140b', '#4f2a17'],
};

export const drawPiece = (ctx: Ctx, id: FillId, seed = 1) => PIECES[id](ctx, seed);

const urls = new Map<string, string>();
/** A picture of a filling for the page. */
export function foodUrl(id: FillId): string {
  let url = urls.get(id);
  if (!url) {
    const [canvas, ctx] = canvasOf(128, 128);
    ctx.translate(64, 64);
    ctx.scale(1.95, 1.95);
    drawPiece(ctx, id, 3);
    url = canvas.toDataURL();
    urls.set(id, url);
  }
  return url;
}

const LONG = 330;

/** The outline of half a bread lying down, `h` high at its middle. */
const loaf = (h: number) =>
  `M${-LONG} 0C${-LONG + 8} ${-h * 0.75} ${-LONG + 90} ${-h} ${-LONG + 170} ${-h}H${LONG - 170}C${LONG - 90} ${-h} ${LONG - 8} ${-h * 0.75} ${LONG} 0C${LONG - 8} ${h * 0.75} ${LONG - 90} ${h} ${LONG - 170} ${h}H${-LONG + 170}C${-LONG + 90} ${h} ${-LONG + 8} ${h * 0.75} ${-LONG} 0Z`;

/** How high a strip of filling lies in the open bread, the first at the back. */
export const stripY = (i: number, n: number) => (n <= 1 ? 6 : -26 + (i * 68) / (n - 1));

/**
 * The bread lying open, about 680 by 330 with the middle of the fillings at the origin. `drop` says how far each
 * filling still is above it (0: lies in it).
 */
export function drawOpen(ctx: Ctx, fills: readonly FillId[], drop: (id: FillId) => number) {
  // The upper half, folded back.
  at(ctx, 0, -104, () => {
    path(ctx, '#9a5a1c', loaf(66));
    at(ctx, 0, -5, () => path(ctx, '#d98f35', loaf(62)));
    at(ctx, 0, 8, () => path(ctx, '#fbe7b6', loaf(47)), [0.955, 1]);
    at(ctx, 0, 13, () => path(ctx, '#fff4d3', loaf(38)), [0.93, 1]);
    for (let i = 0; i < 30; i++)
      oval(
        ctx,
        '#edd096',
        noise(i, 5) * 540 - 270,
        noise(i, 6) * 50 - 14,
        3 + noise(i, 7) * 5,
        2 + noise(i, 8) * 3,
      );
  });
  // The lower half.
  at(ctx, 0, 24, () => {
    path(ctx, '#8d4f17', loaf(82));
    at(ctx, 0, -7, () => path(ctx, '#cf8129', loaf(78)));
    at(ctx, 0, -13, () => path(ctx, '#fbe7b6', loaf(61)), [0.955, 1]);
    at(ctx, 0, -10, () => path(ctx, '#fff1cb', loaf(52)), [0.93, 1]);
    for (let i = 0; i < 26; i++)
      oval(
        ctx,
        '#edd096',
        noise(i, 1) * 540 - 270,
        noise(i, 2) * 66 - 42,
        3 + noise(i, 3) * 5,
        2 + noise(i, 4) * 3,
      );
  });
  const smears = fills.filter((id) => SMEARS[id]);
  const rest = fills.filter((id) => !SMEARS[id]);
  const order = [...smears, ...rest];
  for (const [i, id] of order.entries()) {
    const up = drop(id);
    const y = stripY(i, order.length) - up * 240;
    ctx.save();
    ctx.globalAlpha = 1 - Math.min(1, up * 0.9);
    const smear = SMEARS[id];
    if (smear) {
      const wave = (k: number, dy: number) => {
        let d = `M-250 ${dy}`;
        for (let x = -250; x < 250; x += 50)
          d += `q25 ${(noise(x, k) - 0.8) * 34} 50 ${(noise(x, k + 1) - 0.5) * 8}`;
        for (let x = 250; x > -250; x -= 50)
          d += `q-25 ${(1 - noise(x, k + 2) * 0.6) * 34} -50 ${(noise(x, k + 3) - 0.5) * 6}`;
        return `${d}Z`;
      };
      const seed = FILL_IDS.indexOf(id) * 7;
      path(ctx, smear[0], wave(seed, y + 5));
      at(ctx, 0, y, () => path(ctx, smear[1], wave(seed, 0)), [0.98, 0.85]);
      for (const x of [-170, -10, 160]) at(ctx, x, y + 2, () => PIECES[id](ctx, x), 0.9);
    } else {
      const count = 8;
      for (let k = 0; k < count; k++) {
        const x = -245 + (k * 490) / (count - 1) + (noise(k, i) - 0.5) * 12;
        const edge = 1 - Math.abs(x) / 1500;
        at(
          ctx,
          x,
          y * edge + (noise(i, k) - 0.5) * 6,
          () => {
            ctx.save();
            ctx.globalAlpha *= 0.16;
            oval(ctx, '#3b1c08', 2, 5, 29, 21);
            ctx.restore();
            PIECES[id](ctx, k + 1);
          },
          1.16,
          (noise(k, i + 5) - 0.5) * 0.5,
        );
      }
    }
    ctx.restore();
  }
}

/** A bread closed over its fillings, about 60 by 26, as it lies on the counter or in a hand. */
export function drawClosed(ctx: Ctx, mask: number, wrapped = false) {
  path(
    ctx,
    '#a8621f',
    'M-30 5C-31 -2 -22 0 0 0C22 0 31 -2 30 5C28 13 16 14 0 14C-16 14 -28 13 -30 5Z',
  );
  const fills = fillsOf(mask).slice(0, 7);
  for (const [i, id] of fills.entries()) {
    const color = EDGE[id];
    for (let k = 0; k < 3; k++)
      oval(
        ctx,
        color,
        -23 + ((i + k * fills.length) * 46) / (fills.length * 3 - 1),
        1 + (i % 2),
        5,
        3.6,
      );
  }
  path(ctx, '#d98f35', 'M-31 0C-31 -11 -17 -15 0 -15C17 -15 31 -11 31 0C25 3 -25 3 -31 0Z');
  path(ctx, '#f0b45a', 'M-24 -5C-20 -12 -8 -13 2 -13C12 -13 20 -11 24 -7C12 -10 -10 -9 -24 -5Z');
  stroke(ctx, '#a8621f', 1.6, 'M-12 -11L-6 -5M0 -12L6 -6M12 -11L17 -6');
  if (!wrapped) return;
  path(ctx, '#f4f1e6', 'M-33 -13L2 -16L4 15L-31 16Z');
  path(ctx, '#d9d3c0', 'M2 -16L4 15L-4 15L-5 -15Z');
  stroke(ctx, '#d7372b', 2.4, 'M-31 -3L-4 -5M-30 5L-4 4');
}

/** The colour a filling shows at the edge of a closed bread. */
export const EDGE: Record<FillId, string> = {
  bo: '#ffdf6b',
  'dua-leo': '#8ccf5e',
  pate: '#8a4d2c',
  ot: '#d92626',
  trung: '#ffab2e',
  'cha-lua': '#f6d9c4',
  'do-chua': '#ff9a3d',
  'sua-dac': '#fff6dd',
  ngo: '#4a9a3c',
  'cha-bong': '#e9b566',
  'xiu-mai': '#b4573a',
  'ca-moi': '#8ba0b2',
  'thit-nguoi': '#e47a83',
  'dau-hu': '#e8a33a',
  'pho-mai': '#ffc83a',
  nam: '#a87048',
  'thit-nuong': '#8d3d18',
  chuoi: '#fff0b8',
  'cha-ca': '#f0ae45',
  'heo-quay': '#c96a2a',
  'sa-te': '#d6361a',
  'bo-kho': '#7c3420',
  tom: '#ff9a55',
  'trung-muoi': '#f07d14',
  'rong-bien': '#1f5a45',
  kem: '#f7b6c4',
  'ca-phe': '#4f2a17',
  'sau-rieng': '#ffe582',
};
