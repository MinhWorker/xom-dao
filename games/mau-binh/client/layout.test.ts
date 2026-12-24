import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import {
  cardSpot,
  Eye,
  FURNITURE,
  layoutTable,
  type Rect,
  rowBox,
  rowOf,
  slotOf,
  spread,
} from './layout.js';

/** Phones lying down and upright, tablets and monitors. */
const WINDOWS = [
  [844, 390],
  [667, 375],
  [932, 430],
  [390, 844],
  [375, 667],
  [1024, 768],
  [768, 1024],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
] as const;

const apart = (a: Rect, b: Rect) =>
  a.right <= b.left + 0.5 ||
  b.right <= a.left + 0.5 ||
  a.bottom <= b.top + 0.5 ||
  b.bottom <= a.top + 0.5;

const cases = WINDOWS.flatMap(([w, h]) => [2, 3, 4].map((count) => [w, h, count] as const));

describe('the eye', () => {
  it('finds the point of the mat it shows', () => {
    const eye = new Eye(844, 390);
    for (const [x, z] of [
      [0, 0],
      [-7, 3],
      [5, -4],
    ] as const) {
      const p = eye.screen(x, z);
      const back = eye.ground(p.x, p.y);
      expect(back.x).toBeCloseTo(x);
      expect(back.z).toBeCloseTo(z);
    }
    expect(eye.screen(0, 0)).toEqual({ x: 422, y: 195 });
  });
});

describe('labels', () => {
  it('make room for each other where they meet, and stay put elsewhere', () => {
    const at = (left: number, y: number) => ({ left, right: left + 80, y });
    const ys = spread([at(0, 100), at(40, 106), at(200, 104), at(20, 128)], 22);
    expect(ys[2]).toBe(104);
    const met = [ys[0], ys[1], ys[3]] as [number, number, number];
    expect(met[1] - met[0]).toBeGreaterThan(21);
    expect(met[2] - met[1]).toBeGreaterThan(21);
    const labels = [100, 106, 128];
    expect(Math.max(...met.map((y, i) => Math.abs(y - (labels[i] ?? 0))))).toBeLessThan(12);
  });
});

describe('the table', () => {
  it.each(cases)(
    'keeps cards and plates apart and in the window: %i×%i, %i seats',
    (w, h, count) => {
      const t = layoutTable(w, h, count, 0);
      const { bar, edge, buttons } = FURNITURE[t.size];
      const { plate } = t;
      const plateBox = (p: { x: number; y: number }) => ({
        left: p.x,
        top: p.y,
        right: p.x + plate.w,
        bottom: p.y + plate.h,
      });
      const round = { left: 0, top: 0, right: edge, bottom: edge + bar };
      const hub = { left: w - HUB_CORNER.width, top: 0, right: w, bottom: HUB_CORNER.height };
      const open = [
        ...t.seats.map((s) => rowBox(t.eye, s.block)),
        ...t.seats.map((s) => plateBox(s.plate)),
        round,
        hub,
      ];
      const press = t.tall
        ? { left: w - 2 * buttons, top: h - edge - 48, right: w, bottom: h }
        : { left: w - edge - buttons, top: h * 0.6, right: w, bottom: h };
      const arranging = [
        rowBox(t.eye, t.hand),
        ...t.seats.map((s) => plateBox(s.aside)),
        round,
        hub,
        press,
      ];
      for (const things of [open, arranging])
        for (const [i, a] of things.entries()) {
          expect(a.left).toBeGreaterThanOrEqual(-0.5);
          expect(a.right).toBeLessThanOrEqual(w + 0.5);
          expect(a.top).toBeGreaterThanOrEqual(-0.5);
          expect(a.bottom).toBeLessThanOrEqual(h + 0.5);
          for (const [j, b] of things.entries())
            if (j > i) expect(apart(a, b), `${i} and ${j}`).toBe(true);
        }
    },
  );

  it("makes everyone's cards large enough to read on a phone", () => {
    const t = layoutTable(844, 390, 4, 0);
    const wide = (z: number, scale: number) => t.eye.unit(z) * scale;
    expect(wide(t.hand.z, t.hand.scale)).toBeGreaterThan(74);
    for (const s of t.seats) expect(wide(s.block.z, s.block.scale)).toBeGreaterThan(42);
  });

  it('seats the viewer nearest and the next to play on their right', () => {
    const sides = (count: number, viewer: number) =>
      layoutTable(844, 390, count, viewer).seats.map((s) => s.side);
    expect(sides(4, 2)).toEqual(['far', 'left', 'near', 'right']);
    expect(sides(2, 1)).toEqual(['far', 'near']);
  });

  it('lays each row over the one behind it, and each card over the last', () => {
    const { block } = layoutTable(844, 390, 4, 0).seats[0] as {
      block: Parameters<typeof cardSpot>[0];
    };
    expect([0, 4, 5, 9, 10, 12].map(rowOf)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(slotOf(2, 1)).toBe(11);
    expect(cardSpot(block, 0).bed).toBeGreaterThan(cardSpot(block, 9).bed);
    expect(cardSpot(block, 1).bed).toBeGreaterThan(cardSpot(block, 0).bed);
    expect(cardSpot(block, 0).z).toBeGreaterThan(cardSpot(block, 5).z);
  });
});
