/** The plots: soil by its wetness, and rows of rice drawn once per kind and age, then swayed. */
import type { CropId } from '../server/game/content.js';
import { type Ctx, Iso, scatter } from './iso.js';
import { PLOT_D, PLOT_W } from './places.js';

/** Leaf, dark leaf, ear, and how tall it stands. */
const LOOKS: Record<CropId, { leaf: string; deep: string; ear: string; tall: number }> = {
  te: { leaf: '#8fb04a', deep: '#5f8a3a', ear: '#e9bb45', tall: 1 },
  dau: { leaf: '#6f9a46', deep: '#47733a', ear: '#a9c95a', tall: 0.72 },
  nep: { leaf: '#9dbb58', deep: '#6b913f', ear: '#f3dc92', tall: 1.06 },
  thom: { leaf: '#86ad5c', deep: '#4f8248', ear: '#d3cc62', tall: 1.12 },
  com: { leaf: '#9cc255', deep: '#64963c', ear: '#b9cf6a', tall: 0.98 },
  st: { leaf: '#7da24a', deep: '#4a7a3c', ear: '#db8f3c', tall: 1.16 },
};
export const ROWS = 4;
/** Ages a crop is drawn at: seedling, growing, tall, in ear, ripe. */
export const AGES = 5;
export const ageOf = (grown: number, ripe: boolean) =>
  ripe ? 4 : grown < 0.16 ? 0 : grown < 0.42 ? 1 : grown < 0.7 ? 2 : 3;

/** How high each age stands, against the next: crops grow between drawings by stretching. */
const HEIGHT = [9, 17, 25, 29, 28];

function clump(iso: Iso, x: number, y: number, crop: CropId, age: number, r: () => number) {
  const { c } = iso;
  const look = LOOKS[crop];
  const h = (HEIGHT[age] ?? 20) * look.tall * (0.9 + r() * 0.2);
  const ripe = age === 4;
  if (crop === 'dau' && age > 0) {
    const s = h / 24;
    for (const [dx, dy, a] of [
      [-6, -8, -0.5],
      [6, -9, 0.5],
      [0, -15, 0],
      [-5, -19, -0.3],
      [6, -20, 0.4],
    ] as const) {
      if (age < 2 && dy < -14) continue;
      c.beginPath();
      c.ellipse(x + dx * s * 1.2, y + dy * s, 5.4 * s + 1, 3.8 * s + 1, a, 0, Math.PI * 2);
      c.fillStyle = dy < -14 ? look.leaf : look.deep;
      c.fill();
      iso.ink(1.1);
    }
    if (age >= 3)
      for (const dx of [-7, 0, 7])
        iso.shape('M0 0Q3 5 0 11Q-3 5 0 0Z', ripe ? '#c9b04a' : look.ear, x + dx, y - 12 * s, 1.1);
    return;
  }
  const blades = age === 0 ? 3 : 5;
  for (let i = 0; i < blades; i++) {
    const t = i - (blades - 1) / 2;
    const lean = t * (age === 0 ? 2.6 : 4.4) + (r() - 0.5) * 2;
    const top = h * (1 - Math.abs(t) * 0.12);
    const w = age === 0 ? 1.1 : 1.9;
    c.beginPath();
    c.moveTo(x + t * 1.4 - w, y);
    c.quadraticCurveTo(x + t * 2 - w, y - top * 0.6, x + lean, y - top);
    c.quadraticCurveTo(x + t * 2 + w, y - top * 0.5, x + t * 1.4 + w, y);
    c.closePath();
    c.fillStyle = ripe ? (i % 2 ? '#d5ba52' : '#b9a044') : i % 2 ? look.leaf : look.deep;
    c.fill();
    iso.ink(age === 0 ? 0.8 : 1, '#3c4a24');
  }
  if (age < 3) return;
  const droop = ripe ? 7 : 2.5;
  for (const side of [-1, 1, 0.25]) {
    const [ex, ey] = [x + side * (4 + droop * 0.7), y - h + (ripe ? 5 : -1)];
    c.beginPath();
    c.moveTo(x + side * 2, y - h * 0.86);
    c.quadraticCurveTo(x + side * 4, y - h - 4, ex, ey);
    c.quadraticCurveTo(ex + side * 2, ey + droop, ex - side, ey + droop + 2);
    c.quadraticCurveTo(ex - side * 4, ey + 1, x + side * 2, y - h * 0.86);
    c.fillStyle = ripe ? look.ear : '#c9c869';
    c.fill();
    iso.ink(0.9, ripe ? '#7a4f1c' : '#5b6a2c');
  }
}

/** One row of a plot's crop, level across the plot, its middle at (0, 0). */
export function paintRow(c: Ctx, crop: CropId, age: number, row: number) {
  const iso = new Iso(c);
  const r = scatter(row * 37 + age * 5 + 3);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (PLOT_W - 12) + (row % 2 ? 3 : -3);
    clump(iso, x + (r() - 0.5) * 2, (r() - 0.5) * 2, crop, age, r);
  }
}
/** Where a row stands, from the plot's middle. */
export const rowAt = (row: number) => ((row + 0.72) / ROWS - 0.5) * PLOT_D;

export type Bed = 'wild' | 'sale' | 'stubble' | 'ploughed' | 'dry' | 'wet';

const [W, D] = [PLOT_W / 2, PLOT_D / 2];
/** How far the far dyke's inner face shows over a bed. */
const WALL = 7;

/** The ground of a plot, its middle at (0, 0). `soil` runs from 0 (pale, spent) to 2 (dark, rich). */
export function paintBed(c: Ctx, bed: Bed, soil: number) {
  const iso = new Iso(c);
  const earth = ['#c9a877', '#a87a4a', '#80552f'][soil] ?? '#a87a4a';
  const dark = ['#a5814f', '#825a33', '#5c3a20'][soil] ?? '#825a33';
  const block = (x0: number, y0: number, x1: number, y1: number, fill: string, line = iso.line) => {
    c.beginPath();
    c.rect(x0, y0, x1 - x0, y1 - y0);
    c.fillStyle = fill;
    c.fill();
    iso.ink(line);
  };
  const r = scatter(13 + soil);
  /** `n` places strewn evenly over the bed, each a little off its square. */
  const strewn = (across: number, down: number, draw: (x: number, y: number) => void) => {
    c.beginPath();
    for (let row = 0; row < down; row++) {
      for (let i = 0; i < across; i++) {
        const x = ((i + 0.5 + (r() - 0.5) * 0.7 + (row % 2 ? 0.2 : -0.2)) / across - 0.5) * 2 * W;
        draw(x * 0.9, -D + WALL + ((row + 0.6 + (r() - 0.5) * 0.5) / down) * (2 * D - WALL - 3));
      }
    }
  };
  if (bed === 'wild' || bed === 'sale') {
    block(-W, -D, W, D, bed === 'sale' ? '#c6c27a' : '#b5b56e');
    strewn(8, 3, (x, y) => {
      c.moveTo(x - 4, y - 5);
      c.lineTo(x, y);
      c.lineTo(x + 1, y - 8);
      c.moveTo(x + 5, y - 5);
      c.lineTo(x, y);
    });
    iso.ink(1.3, '#7f8a45');
    return;
  }
  block(-W, -D, W, D, bed === 'wet' ? '#6f9f97' : earth);
  block(-W, -D, W, -D + WALL, dark, 1);
  if (bed === 'wet') {
    strewn(7, 4, (x, y) => {
      c.moveTo(x - 9, y);
      c.quadraticCurveTo(x - 4.5, y - 3, x, y);
      c.quadraticCurveTo(x + 4.5, y + 3, x + 9, y);
    });
    iso.ink(1.2, '#cfe3d6');
    return;
  }
  if (bed === 'ploughed') {
    const ridges = 5;
    const deep = (2 * D - WALL - 2) / ridges;
    for (let i = 0; i < ridges; i++) {
      const top = -D + WALL + 1 + i * deep;
      const crest = () => {
        c.beginPath();
        c.moveTo(-W + 3, top + 3);
        for (let k = 1; k <= 8; k++) {
          const x = -W + 3 + ((2 * W - 6) * k) / 8;
          c.quadraticCurveTo(x - W / 8, top + 0.6 + r() * 2.2, x, top + 2 + r() * 1.6);
        }
      };
      crest();
      c.lineTo(W - 3, top + deep);
      c.lineTo(-W + 3, top + deep);
      c.closePath();
      c.fillStyle = dark;
      c.fill();
      iso.ink(1.1, '#4a2f1b');
      c.beginPath();
      for (let k = 0; k < 11; k++) {
        const x = (r() - 0.5) * 2 * (W - 12);
        c.moveTo(x, top + deep * 0.62);
        c.lineTo(x + 6 + r() * 6, top + deep * 0.62);
      }
      iso.ink(1.6, earth);
    }
    return;
  }
  if (bed === 'dry') {
    strewn(6, 3, (x, y) => {
      c.moveTo(x - 11, y - 2);
      c.lineTo(x - 3, y + 2);
      c.lineTo(x + 3, y - 3);
      c.lineTo(x + 11, y);
      c.moveTo(x - 3, y + 2);
      c.lineTo(x - 1, y + 7);
    });
    iso.ink(1.4, dark);
    return;
  }
  c.beginPath();
  for (let row = 0; row < ROWS; row++) {
    for (let i = 0; i < 12; i++) {
      const x = ((i + 0.5) / 12 - 0.5) * (PLOT_W - 14) + (row % 2 ? 2 : -2) + (r() - 0.5) * 2;
      const y = rowAt(row) + 2;
      for (const d of [-2.6, 0, 2.6]) {
        c.moveTo(x + d * 0.6, y);
        c.lineTo(x + d * 1.3, y - 6 - r() * 2);
      }
    }
  }
  iso.ink(2.8, '#4a3a20');
  iso.ink(1.4, '#e3bd5c');
}
