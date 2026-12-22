import { describe, expect, it } from 'vitest';
import { BOX, type Box, LID_HOLDS, lidSpot, meets, merge, stepIn, trayPlan } from './layout.js';

const PANELS = { side: 166, high: 190, gap: 12 };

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
      expect(stack * BOX.h + PANELS.high + 2 * PANELS.gap).toBeLessThanOrEqual(h + 1e-6);
    }
  });

  it('prefers panels above and below on an upright phone, beside on a wide one', () => {
    expect(stepIn('stack', 390, 844, PANELS)).toBeGreaterThan(stepIn('split', 390, 844, PANELS));
    expect(stepIn('split', 844, 390, PANELS)).toBeGreaterThan(stepIn('stack', 844, 390, PANELS));
  });

  it('has no room for a column higher than the window', () => {
    expect(stepIn('column', 844, 200, PANELS)).toBe(0);
  });
});

describe('trayPlan', () => {
  it('keeps the bowl and the lid inside the tray and apart', () => {
    for (const tray of [
      { x: 10, y: 20, w: 190, h: 116 },
      { x: 0, y: 0, w: 370, h: 90 },
      { x: 5, y: 5, w: 90, h: 260 },
    ]) {
      const plan = trayPlan(tray);
      if (!plan) throw new Error('no plan');
      const { unit, bowl, lid } = plan;
      for (const [foot, r, up] of [
        [bowl, 3.1, 4.3],
        [lid, 2.75, 2.7],
      ] as const) {
        expect(foot.x - r * unit).toBeGreaterThanOrEqual(tray.x);
        expect(foot.x + r * unit).toBeLessThanOrEqual(tray.x + tray.w);
        expect(foot.y - up * unit).toBeGreaterThanOrEqual(tray.y - 1e-6);
        expect(foot.y + r * 0.88 * unit).toBeLessThanOrEqual(tray.y + tray.h + 1e-6);
      }
      expect(Math.hypot(bowl.x - lid.x, bowl.y - lid.y)).toBeGreaterThan(5.5 * unit);
    }
  });

  it('gives up where there is no room', () => {
    expect(trayPlan({ x: 0, y: 0, w: 200, h: 0 })).toBeNull();
  });
});

describe('lidSpot', () => {
  it('keeps every stone within the lid and those of a layer apart', () => {
    const spots = Array.from({ length: LID_HOLDS }, (_, i) => lidSpot(i));
    for (const [i, a] of spots.entries()) {
      expect(Math.hypot(a.x, a.z)).toBeLessThan(2.1);
      for (const b of spots.slice(i + 1))
        if (a.y === b.y) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5);
    }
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

  it('cuts at the edge and drops what is outside', () => {
    expect(
      merge(
        [
          { x: -5, y: -5, w: 10, h: 10 },
          { x: 300, y: 10, w: 10, h: 10 },
        ],
        within,
      ),
    ).toEqual([{ x: 0, y: 0, w: 6, h: 6 }]);
  });
});
