/** The plots: soil by its wetness, and rows of rice drawn once per kind and age, then swayed. */
import type { CropId } from '../server/game/content.js';
import { type Ctx, Iso, isoX, isoY, scatter } from './iso.js';
import { SIDE } from './places.js';

/** Leaf, dark leaf, ear, and how tall it stands. */
const LOOKS: Record<CropId, { leaf: string; deep: string; ear: string; tall: number }> = {
  te: { leaf: '#8fb04a', deep: '#5f8a3a', ear: '#e9bb45', tall: 1 },
  dau: { leaf: '#6f9a46', deep: '#47733a', ear: '#a9c95a', tall: 0.72 },
  nep: { leaf: '#9dbb58', deep: '#6b913f', ear: '#f3dc92', tall: 1.06 },
  thom: { leaf: '#86ad5c', deep: '#4f8248', ear: '#d3cc62', tall: 1.12 },
  com: { leaf: '#9cc255', deep: '#64963c', ear: '#b9cf6a', tall: 0.98 },
  st: { leaf: '#7da24a', deep: '#4a7a3c', ear: '#db8f3c', tall: 1.16 },
};
export const ROWS = 5;
/** Ages a crop is drawn at: seedling, growing, tall, in ear, ripe. */
export const AGES = 5;
export const ageOf = (grown: number, ripe: boolean) =>
  ripe ? 4 : grown < 0.16 ? 0 : grown < 0.42 ? 1 : grown < 0.7 ? 2 : 3;

/** How high each age stands, against the next: crops grow between drawings by stretching. */
const HEIGHT = [9, 18, 27, 31, 30];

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

/** One row of a plot's crop, along u, its middle at (0, 0). */
export function paintRow(c: Ctx, crop: CropId, age: number, row: number) {
  const iso = new Iso(c);
  const r = scatter(row * 37 + age * 5 + 3);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * SIDE * 0.9;
    clump(iso, isoX(u, 0), isoY(u, 0) + (r() - 0.5) * 2, crop, age, r);
  }
}
/** Where a row's middle is, from the plot's. */
export function rowAt(row: number) {
  const v = ((row + 0.5) / ROWS - 0.5) * SIDE * 0.92;
  return { x: isoX(0, v), y: isoY(0, v) + 3 };
}

export type Bed = 'wild' | 'sale' | 'stubble' | 'ploughed' | 'dry' | 'wet';

/** The ground of a plot, its middle at (0, 0). `soil` runs from 0 (pale, spent) to 2 (dark, rich). */
export function paintBed(c: Ctx, bed: Bed, soil: number) {
  const iso = new Iso(c);
  const e = SIDE / 2;
  const earth = ['#c9a877', '#a87a4a', '#80552f'][soil] ?? '#a87a4a';
  const dark = ['#a5814f', '#825a33', '#5c3a20'][soil] ?? '#825a33';
  const square = (z: number, k = 1) =>
    [
      [-e * k, -e * k, z],
      [e * k, -e * k, z],
      [e * k, e * k, z],
      [-e * k, e * k, z],
    ] as const;
  const r = scatter(13 + soil);
  if (bed === 'wild' || bed === 'sale') {
    iso.poly(square(0), bed === 'sale' ? '#c6c27a' : '#b5b56e');
    c.beginPath();
    for (let i = 0; i < 26; i++) {
      const [u, v] = [(r() - 0.5) * 1.75, (r() - 0.5) * 1.75];
      const [x, y] = [isoX(u, v), isoY(u, v)];
      c.moveTo(x - 4, y - 5);
      c.lineTo(x, y);
      c.lineTo(x + 1, y - 8);
      c.moveTo(x + 5, y - 5);
      c.lineTo(x, y);
    }
    iso.ink(1.3, '#7f8a45');
    return;
  }
  // The bed lies a little under the dykes: the far walls show.
  iso.poly(square(-1), bed === 'wet' ? '#6f9f97' : earth);
  iso.poly(
    [
      [-e, -e, 0],
      [e, -e, 0],
      [e, -e + 0.12, -1],
      [-e + 0.12, -e + 0.12, -1],
      [-e + 0.12, e, -1],
      [-e, e, 0],
    ],
    dark,
    1,
  );
  if (bed === 'wet') {
    c.beginPath();
    for (let i = 0; i < 9; i++) {
      const [u, v] = [(r() - 0.5) * 1.6, (r() - 0.5) * 1.6];
      const [x, y] = [isoX(u, v), isoY(u, v)];
      c.moveTo(x - 7, y);
      c.quadraticCurveTo(x - 3, y - 3, x, y);
      c.quadraticCurveTo(x + 3, y + 3, x + 7, y);
    }
    iso.ink(1.2, '#cfe3d6');
    return;
  }
  if (bed === 'ploughed') {
    for (let i = 0; i < 6; i++) {
      const v = ((i + 0.5) / 6 - 0.5) * 1.8;
      iso.poly(
        [
          [-0.92, v - 0.1, -1],
          [0.92, v - 0.1, -1],
          [0.92, v, 4],
          [-0.92, v, 4],
        ],
        earth,
        0,
      );
      iso.poly(
        [
          [-0.92, v, 4],
          [0.92, v, 4],
          [0.92, v + 0.12, -1],
          [-0.92, v + 0.12, -1],
        ],
        dark,
        0,
      );
      iso.lines(
        [
          [
            [-0.92, v, 4],
            [0.92, v, 4],
          ],
        ],
        '#4a2f1b',
        1,
      );
    }
    return;
  }
  c.beginPath();
  for (let i = 0; i < 13; i++) {
    const [u, v] = [(r() - 0.5) * 1.7, (r() - 0.5) * 1.7];
    const [x, y] = [isoX(u, v), isoY(u, v)];
    if (bed === 'dry') {
      c.moveTo(x - 9, y - 2);
      c.lineTo(x - 2, y + 2);
      c.lineTo(x + 3, y - 3);
      c.lineTo(x + 9, y);
      c.moveTo(x - 2, y + 2);
      c.lineTo(x, y + 6);
    } else {
      for (const d of [-3, 0, 3]) {
        c.moveTo(x + d, y);
        c.lineTo(x + d * 1.4, y - 7);
      }
    }
  }
  if (bed === 'dry') iso.ink(1.4, dark);
  else {
    iso.ink(3, '#4a3a20');
    iso.ink(1.5, '#e3bd5c');
  }
}
