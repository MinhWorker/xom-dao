/** What never moves: the printed sky and hills, meadows, dykes, paths, trees and the river. */

import { FIELD } from '../server/game/tuning.js';
import { INK } from './icons.js';
import { type Ctx, Iso, scatter } from './iso.js';
import {
  buildingAt,
  CORNER,
  DYKE_X,
  DYKE_Y,
  FIELD_BOX,
  PLOT_D,
  PLOT_W,
  plotAt,
  WORLD,
} from './places.js';

/** Colours of the ground and trees in Xuân, Hạ, Thu, Đông. */
const YEAR = [
  {
    paper: '#f3e6c6',
    far: '#c5cda4',
    near: '#a9bb82',
    grass: '#b9c67c',
    tuft: '#7f9a49',
    leaf: '#6f9a46',
    leaf2: '#8fb35a',
    dyke: '#b6a25a',
  },
  {
    paper: '#f5e4b8',
    far: '#b9cb9c',
    near: '#94b272',
    grass: '#a5bf6a',
    tuft: '#5f8a3c',
    leaf: '#4f8040',
    leaf2: '#6f9a46',
    dyke: '#a99a52',
  },
  {
    paper: '#f6dfb4',
    far: '#d8c492',
    near: '#c6a968',
    grass: '#cfbd6c',
    tuft: '#a58a3a',
    leaf: '#a9822f',
    leaf2: '#d0963a',
    dyke: '#b99a55',
  },
  {
    paper: '#e9e2cf',
    far: '#c3c8b8',
    near: '#a9b19c',
    grass: '#bfc09a',
    tuft: '#8c9270',
    leaf: '#6f7f5a',
    leaf2: '#8c9872',
    dyke: '#a8966a',
  },
] as const;
export type Tones = (typeof YEAR)[number];
export const tonesOf = (season: number): Tones => YEAR[season] ?? YEAR[0];

export const RIVER_Y = 432;

function hills(c: Ctx, tones: Tones) {
  const { left, right, top } = WORLD;
  c.fillStyle = tones.paper;
  c.fillRect(left, top, right - left, WORLD.bottom - top);
  // Flecks of shell, as on giấy điệp.
  const r = scatter(31);
  c.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 900; i++) {
    c.fillRect(left + r() * (right - left), top + r() * 260, 1 + r() * 2.4, 1);
  }
  const ridge = (base: number, high: number, step: number, fill: string, seed: number) => {
    const q = scatter(seed);
    c.beginPath();
    c.moveTo(left - 10, 80);
    c.lineTo(left - 10, base);
    for (let x = left - 10; x < right; ) {
      const w = step * (0.7 + q() * 0.6);
      const h = high * (0.55 + q() * 0.6);
      c.bezierCurveTo(x + w * 0.25, base - h * 1.25, x + w * 0.6, base - h * 1.2, x + w, base);
      x += w;
    }
    c.lineTo(right + 300, 80);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 1.7;
    c.strokeStyle = INK;
    c.stroke();
  };
  ridge(-104, 74, 290, tones.far, 5);
  ridge(-78, 50, 220, tones.near, 11);
}

function cloudScroll(c: Ctx, x: number, y: number, s: number) {
  const iso = new Iso(c, 1.5);
  iso.shape(
    'M-46 0H44Q58 -2 54 -13Q46 -22 36 -14Q32 -32 12 -30Q-4 -30 -8 -18Q-22 -28 -32 -17Q-52 -20 -54 -8Q-54 0 -46 0Z',
    '#fbf3de',
    x,
    y,
    1.5,
    s,
  );
  iso.shape(
    'M12 -9Q22 -9 21 -16Q17 -22 11 -17M-30 -6Q-22 -5 -21 -11Q-25 -16 -30 -12',
    null,
    x,
    y,
    1.3,
    s,
  );
}

/** A clump of bamboo, leaning out. */
function bamboo(c: Ctx, x: number, y: number, tones: Tones, seed: number, s = 1) {
  const r = scatter(seed);
  const iso = new Iso(c, 1.5);
  for (let i = 0; i < 6; i++) {
    const lean = (i - 2.5) * 11 * s;
    const h = (72 + r() * 34) * s;
    const x0 = x + (i - 2.5) * 4.6 * s;
    const bend = `M${x0} ${y}Q${x0 + lean * 0.3} ${y - h * 0.6} ${x0 + lean} ${y - h}`;
    iso.shape(bend, null, 0, 0, 5 * s);
    c.strokeStyle = tones.leaf2;
    c.lineWidth = 2.4 * s;
    c.stroke(new Path2D(bend));
    for (let k = 0; k < 5; k++) {
      const t = 0.42 + k * 0.14;
      const px = x0 + lean * t * t;
      const py = y - h * t;
      const d = (k % 2 ? 1 : -1) * (10 + r() * 7) * s;
      iso.shape(
        `M${px} ${py}Q${px + d * 0.6} ${py - 5 * s} ${px + d} ${py + 7 * s}Q${px + d * 0.4} ${py + 5 * s} ${px} ${py}Z`,
        k % 2 ? tones.leaf : tones.leaf2,
        0,
        0,
        1.1,
      );
    }
  }
}

/** An areca palm. */
function palm(c: Ctx, x: number, y: number, tones: Tones, h: number, lean = 6) {
  const iso = new Iso(c, 1.5);
  iso.shape(
    `M${x - 3.4} ${y}Q${x + lean * 0.4 - 3} ${y - h * 0.6} ${x + lean - 2} ${y - h}H${x + lean + 2}Q${x + lean * 0.4 + 3} ${y - h * 0.6} ${x + 3.4} ${y}Z`,
    '#b99a6a',
  );
  c.beginPath();
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const px = x + lean * t * t;
    c.moveTo(px - 3, y - h * t);
    c.lineTo(px + 3, y - h * t);
  }
  iso.ink(1);
  const [tx, ty] = [x + lean, y - h];
  for (const [i, a] of [-172, -140, -108, -72, -40, -8].entries()) {
    const rad = (a * Math.PI) / 180;
    const [ex, ey] = [tx + Math.cos(rad) * 30, ty + Math.sin(rad) * 21 + 9];
    const [mx, my] = [tx + Math.cos(rad) * 17, ty + Math.sin(rad) * 24 - 3];
    iso.shape(
      `M${tx} ${ty}Q${mx} ${my - 5} ${ex} ${ey}Q${mx} ${my + 6} ${tx} ${ty}Z`,
      i % 2 ? tones.leaf : tones.leaf2,
      0,
      0,
      1.3,
    );
  }
}

function banana(c: Ctx, x: number, y: number, tones: Tones, s = 1) {
  const iso = new Iso(c, 1.4);
  iso.shape('M-4 0L-3 -26H3L4 0Z', '#b7b06a', x, y, 1.4, s);
  for (const d of [
    'M0 -24Q-20 -44 -34 -22Q-18 -26 0 -24Z',
    'M0 -24Q20 -46 34 -24Q18 -28 0 -24Z',
    'M0 -24Q-16 -58 -20 -60Q-2 -56 0 -24Z',
    'M0 -24Q8 -58 20 -60Q18 -38 0 -24Z',
  ])
    iso.shape(d, d.includes('58') ? tones.leaf2 : tones.leaf, x, y, 1.4, s);
}

/** A haystack around its pole. */
function haystack(c: Ctx, x: number, y: number, s = 1) {
  const iso = new Iso(c, 1.6);
  iso.shape('M0 -62V-40', null, x, y, 4.4, s);
  iso.shape(
    'M-27 0Q-33 -22 -18 -38Q-8 -52 0 -54Q8 -52 18 -38Q33 -22 27 0Q0 12 -27 0Z',
    '#ecc766',
    x,
    y,
    1.6,
    s,
  );
  iso.shape(
    'M-18 -2L-13 -26M-7 2L-6 -34M7 2L6 -34M18 -2L13 -26M-22 -16L-12 -36M22 -16L12 -36',
    null,
    x,
    y,
    1,
    s,
  );
}

const blob = (c: Ctx, points: readonly (readonly [number, number])[]) => {
  c.beginPath();
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = points[i] as [number, number];
    const [x2, y2] = points[(i + 1) % n] as [number, number];
    if (i === 0) c.moveTo((x1 + x2) / 2, (y1 + y2) / 2);
    const [x3, y3] = points[(i + 2) % n] as [number, number];
    c.quadraticCurveTo(x2, y2, (x2 + x3) / 2, (y2 + y3) / 2);
  }
  c.closePath();
};

export function paintLand(c: Ctx, season: number) {
  const tones = tonesOf(season);
  const { left, right, bottom } = WORLD;
  const iso = new Iso(c);
  hills(c, tones);
  cloudScroll(c, -250, -160, 1.05);
  cloudScroll(c, 330, -176, 0.9);
  cloudScroll(c, 1060, -168, 1.15);
  // The meadow.
  c.fillStyle = tones.grass;
  c.beginPath();
  c.moveTo(left - 20, -78);
  c.bezierCurveTo(left + 300, -112, 100, -50, 420, -74);
  c.bezierCurveTo(700, -96, 1000, -56, right + 20, -84);
  c.lineTo(right + 20, bottom + 20);
  c.lineTo(left - 20, bottom + 20);
  c.closePath();
  c.fill();
  iso.ink();
  const r = scatter(77);
  c.beginPath();
  for (let i = 0; i < 620; i++) {
    const x = left + r() * (right - left);
    const y = -50 + r() * (bottom + 40);
    c.moveTo(x - 4, y - 4);
    c.lineTo(x - 1.4, y);
    c.lineTo(x, y - 6);
    c.lineTo(x + 1.6, y);
    c.lineTo(x + 4.4, y - 4);
  }
  iso.ink(1.15, tones.tuft);
  // The river along the front, with a print's combed waves.
  c.beginPath();
  c.moveTo(left - 20, RIVER_Y - 10);
  c.bezierCurveTo(-200, RIVER_Y + 40, 180, RIVER_Y - 44, 520, RIVER_Y);
  c.bezierCurveTo(820, RIVER_Y + 36, 1100, RIVER_Y - 14, right + 20, RIVER_Y + 14);
  c.lineTo(right + 20, bottom + 20);
  c.lineTo(left - 20, bottom + 20);
  c.closePath();
  c.fillStyle = '#6fa39a';
  c.fill();
  iso.ink(2);
  c.beginPath();
  for (let y = RIVER_Y + 42; y < bottom; y += 17) {
    for (let x = left + ((y / 17) % 2) * 34; x < right; x += 68) {
      const w = 11 + r() * 8;
      c.moveTo(x, y);
      c.quadraticCurveTo(x + w / 2, y - 7, x + w, y);
      c.quadraticCurveTo(x + w * 1.5, y + 7, x + w * 2, y);
    }
  }
  iso.ink(1.6, '#dcebdc');
  // The village's trodden ground and the path out to the fields.
  const v = buildingAt('nha');
  const path = () => {
    c.beginPath();
    c.moveTo(270, 262);
    c.bezierCurveTo(400, 262, 440, 238, 570, 246);
  };
  path();
  c.lineWidth = 50;
  c.strokeStyle = INK;
  c.stroke();
  blob(c, [
    [v.x, v.y - 70],
    [1040, 20],
    [1290, 150],
    [1260, 262],
    [CORNER.x + 20, CORNER.y + 50],
    [800, 414],
    [590, 372],
    [462, 276],
    [520, 150],
  ]);
  c.fillStyle = '#e3c58d';
  c.fill();
  iso.ink(1.8);
  path();
  c.lineWidth = 46.6;
  c.strokeStyle = '#e3c58d';
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const x = 850 + Math.cos(a) * d * 330;
    const y = 200 + Math.sin(a) * d * 158;
    c.moveTo(x, y);
    c.lineTo(x + 3 + r() * 5, y);
  }
  iso.ink(1.2, '#c39e5f');
  dykes(c, tones, r);
  // Trees behind, then beside.
  bamboo(c, -372, 30, tones, 3, 1.05);
  bamboo(c, -430, 66, tones, 8, 0.9);
  bamboo(c, 432, 16, tones, 12, 1.05);
  bamboo(c, 378, 2, tones, 15, 0.8);
  palm(c, 536, 30, tones, 112, 9);
  palm(c, 568, 40, tones, 90, -7);
  palm(c, 1290, 70, tones, 118, 8);
  bamboo(c, 1346, 150, tones, 21, 1);
  banana(c, 648, 6, tones, 0.95);
  banana(c, 1226, 46, tones, 1);
  banana(c, -440, 176, tones, 1.05);
  haystack(c, 362, 136, 1);
  haystack(c, 420, 158, 0.8);
  bamboo(c, -470, 330, tones, 30, 1.1);
  banana(c, 392, 372, tones, 0.9);
  jetty(c);
}

/** The dykes around the plots, with the field's near face, its middle column at x = 0. */
function dykes(c: Ctx, tones: Tones, r: () => number) {
  const iso = new Iso(c);
  const { left, right, top, bottom, front } = FIELD_BOX;
  const [w, h] = [right - left, bottom - top];
  c.beginPath();
  c.rect(left, bottom, w, front);
  c.fillStyle = '#8d6b3d';
  c.fill();
  iso.ink();
  c.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = left + 5 + r() * (w - 22);
    const y = bottom + 5 + Math.floor(r() * 2) * 5;
    c.moveTo(x, y);
    c.lineTo(x + 5 + r() * 9, y);
  }
  iso.ink(1.3, '#6b4c28');
  c.beginPath();
  c.rect(left, top, w, h);
  c.fillStyle = tones.dyke;
  c.fill();
  iso.ink();
  c.beginPath();
  for (let i = 0; i < 210; i++) {
    const plot = plotAt(Math.floor(r() * FIELD.plots));
    const side = r() < 0.5 ? -1 : 1;
    const [x, y] =
      r() < 0.62
        ? [plot.x + (r() - 0.5) * PLOT_W, plot.y + (side * (PLOT_D + DYKE_Y)) / 2 + 3]
        : [plot.x + (side * (PLOT_W + DYKE_X)) / 2, plot.y + (r() - 0.5) * PLOT_D];
    c.moveTo(x - 3, y - 3);
    c.lineTo(x, y);
    c.lineTo(x + 2, y - 5);
  }
  iso.ink(1.2, tones.tuft);
  c.beginPath();
  for (let x = left + 8; x < right - 4; x += 13 + r() * 16) {
    c.moveTo(x - 3, bottom - 3);
    c.lineTo(x, bottom + 3);
    c.lineTo(x + 1, bottom - 5);
    c.moveTo(x + 4, bottom - 2);
    c.lineTo(x, bottom + 3);
  }
  iso.ink(1.3, tones.tuft);
}

function jetty(c: Ctx) {
  const iso = new Iso(c);
  for (let i = 0; i < 5; i++)
    iso.shape(
      'M-24 -4L0 -16L14 -9L-10 3Z',
      '#b9793f',
      CORNER.x - 96 - i * 13,
      CORNER.y + 70 + i * 6.5,
    );
}

/** The banyan at the edge of the village, standing at (0, 0). */
export function paintBanyan(c: Ctx, season: number) {
  const iso = new Iso(c);
  const tones = tonesOf(season);
  iso.shape('M-13 6Q-6 -18 -11 -44H11Q7 -18 15 6Q2 12 -13 6Z', '#8a5a35', 0, 0);
  for (const [x, y, s, f] of [
    [-26, -48, 1, tones.leaf],
    [30, -52, 1.05, tones.leaf],
    [2, -74, 1.2, tones.leaf2],
  ] as const)
    iso.shape(
      'M-26 8Q-38 4 -32 -8Q-34 -22 -18 -22Q-10 -34 4 -28Q20 -34 26 -18Q40 -12 32 2Q28 14 14 9Q0 18 -10 10Q-20 15 -26 8Z',
      f,
      x,
      y,
      1.7,
      s,
    );
}
