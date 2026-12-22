import { describe, expect, it } from 'vitest';
import { BOX, type Box, meets, merge, squareIn, traySpots, trayStep } from './layout.js';

const PANELS = { side: 200, stacked: 120, columned: 300, gap: 10 };

describe('squareIn', () => {
  it('fits the board and its panels in the window', () => {
    for (const [w, h] of [
      [844, 390],
      [390, 844],
      [1280, 720],
      [820, 1180],
    ] as const) {
      const split = squareIn('split', w, h, PANELS);
      const stack = squareIn('stack', w, h, PANELS);
      if (split)
        expect(split * BOX.w + 2 * (PANELS.side + PANELS.gap)).toBeLessThanOrEqual(w + 1e-6);
      expect(split * BOX.h).toBeLessThanOrEqual(h + 1e-6);
      expect(stack * BOX.h + PANELS.stacked + 2 * PANELS.gap).toBeLessThanOrEqual(h + 1e-6);
    }
  });

  it('prefers panels above and below on an upright phone, beside on a wide one', () => {
    expect(squareIn('stack', 390, 844, PANELS)).toBeGreaterThan(
      squareIn('split', 390, 844, PANELS),
    );
    expect(squareIn('split', 844, 390, PANELS)).toBeGreaterThan(
      squareIn('stack', 844, 390, PANELS),
    );
    expect(squareIn('split', 390, 844, PANELS)).toBe(0);
  });

  it('has no room for a column higher than the window', () => {
    expect(squareIn('column', 844, 290, PANELS)).toBe(0);
  });
});

describe('traySpots', () => {
  const all = [...'qrrbbnnpppppppp'];

  it('keeps every taken piece inside the tray', () => {
    for (const tray of [
      { x: 10, y: 20, w: 300, h: 34 },
      { x: 10, y: 20, w: 150, h: 60 },
    ]) {
      const spots = traySpots(all, tray);
      expect(spots).toHaveLength(all.length);
      for (const { x, y } of spots) {
        expect(x).toBeGreaterThanOrEqual(tray.x);
        expect(x).toBeLessThanOrEqual(tray.x + tray.w);
        expect(y).toBeGreaterThan(tray.y);
        expect(y).toBeLessThanOrEqual(tray.y + tray.h);
      }
    }
  });

  it('puts the pawns in a second row of a tall tray', () => {
    const tray = { x: 0, y: 0, w: 150, h: 60 };
    const [queen, pawn] = traySpots(['q', 'p'], tray);
    expect((pawn?.y ?? 0) - (queen?.y ?? 0)).toBeCloseTo(trayStep(tray) * 0.86);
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
