import { describe, expect, it } from 'vitest';
import { BOX, type Box, meets, merge, stepIn, trayPlan, traySpot } from './layout.js';

const PANELS = { side: 200, stacked: 120, columned: 300, gap: 10 };

describe('stepIn', () => {
  it('fits the board and its panels in the window', () => {
    for (const [w, h] of [
      [844, 390],
      [390, 844],
      [1280, 720],
      [820, 1180],
    ] as const) {
      const split = stepIn('split', w, h, PANELS);
      const stack = stepIn('stack', w, h, PANELS);
      if (split)
        expect(split * BOX.w + 2 * (PANELS.side + PANELS.gap)).toBeLessThanOrEqual(w + 1e-6);
      expect(split * BOX.h).toBeLessThanOrEqual(h + 1e-6);
      expect(stack * BOX.h + PANELS.stacked + 2 * PANELS.gap).toBeLessThanOrEqual(h + 1e-6);
    }
  });

  it('prefers panels above and below on an upright phone, beside on a wide one', () => {
    expect(stepIn('stack', 390, 844, PANELS)).toBeGreaterThan(stepIn('split', 390, 844, PANELS));
    expect(stepIn('split', 844, 390, PANELS)).toBeGreaterThan(stepIn('stack', 844, 390, PANELS));
    expect(stepIn('split', 390, 844, PANELS)).toBe(0);
  });

  it('has no room for a column higher than the window', () => {
    expect(stepIn('column', 844, 290, PANELS)).toBe(0);
  });
});

describe('the trays', () => {
  const TRAYS = [
    { x: 10, y: 20, w: 370, h: 30 },
    { x: 10, y: 20, w: 236, h: 62 },
    { x: 10, y: 20, w: 200, h: 52 },
  ];

  it('hold every piece a side can lose, none over another', () => {
    for (const tray of TRAYS) {
      const { step } = trayPlan(tray);
      const spots = Array.from({ length: 15 }, (_, i) => traySpot(i, tray));
      for (const [i, a] of spots.entries()) {
        expect(a.x - step * 0.44).toBeGreaterThanOrEqual(tray.x);
        expect(a.x + step * 0.44).toBeLessThanOrEqual(tray.x + tray.w);
        expect(a.y - step * 0.53).toBeGreaterThanOrEqual(tray.y);
        expect(a.y + step * 0.38).toBeLessThanOrEqual(tray.y + tray.h);
        for (const b of spots.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(step * 0.87);
      }
    }
  });

  it('are one row when long and low, two when they are short', () => {
    expect(TRAYS.map((tray) => trayPlan(tray).rows)).toEqual([1, 2, 2]);
  });
});

describe('merge', () => {
  const within = { width: 200, height: 100 };
  const covers = (boxes: Box[], b: Box) =>
    boxes.some((o) => o.x <= b.x && o.y <= b.y && o.x + o.w >= b.x + b.w && o.y + o.h >= b.y + b.h);

  it('covers every box in whole pixels with none overlapping', () => {
    const boxes = [
      { x: 10.4, y: 10.2, w: 20, h: 20 },
      { x: 25, y: 25, w: 20, h: 20 },
      { x: 120, y: 40, w: 10.5, h: 10 },
      { x: 40, y: 12, w: 85, h: 4 },
    ];
    const out = merge(boxes, within);
    for (const b of boxes) expect(covers(out, b)).toBe(true);
    for (const a of out) {
      expect([a.x, a.y, a.w, a.h].every(Number.isInteger)).toBe(true);
      for (const b of out) if (a !== b) expect(meets(a, b)).toBe(false);
    }
  });

  it('leaves far boxes apart, cuts at the edge and drops what is outside', () => {
    const out = merge(
      [
        { x: -5, y: -5, w: 10, h: 10 },
        { x: 190, y: 90, w: 50, h: 50 },
        { x: 300, y: 10, w: 10, h: 10 },
      ],
      within,
    );
    expect(out).toEqual([
      { x: 0, y: 0, w: 6, h: 6 },
      { x: 189, y: 89, w: 11, h: 11 },
    ]);
  });
});
