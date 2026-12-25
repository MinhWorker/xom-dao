import { describe, expect, it } from 'vitest';
import { COLUMN, cellSpot, layoutOf, type Rect, swipeOf } from './layout.js';

const HUB = { width: 156, height: 52 };
const WINDOWS = [
  [640, 360],
  [854, 480],
  [932, 430],
  [1024, 768],
  [1280, 720],
  [2560, 1440],
  [800, 800],
  [360, 640],
  [390, 844],
  [768, 1024],
] as const;
const apart = (a: Rect, b: Rect) =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('layoutOf', () => {
  it.each(WINDOWS)('fits %i × %i with nothing over anything else', (w, h) => {
    const it = layoutOf(w, h, HUB);
    const corner = { x: w - HUB.width, y: 0, w: HUB.width, h: HUB.height };
    const all = [it.tray, it.sums, it.tools];
    for (const [i, a] of all.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(w);
      expect(a.y + a.h).toBeLessThanOrEqual(h);
      expect(apart(a, corner)).toBe(true);
      for (const b of all.slice(i + 1)) expect(apart(a, b)).toBe(true);
    }
    expect(it.sums.w).toBeGreaterThanOrEqual(Math.min(COLUMN, w));
    expect(it.cell).toBeGreaterThan(60);
  });

  it('keeps the cells inside the frame', () => {
    const it = layoutOf(1280, 720, HUB);
    const last = cellSpot(it, 15);
    expect(last.x + it.cell + it.gap + it.frame).toBeCloseTo(it.tray.w);
  });
});

describe('swipeOf', () => {
  it('waits for a clear way', () => {
    expect(swipeOf(10, 3)).toBeNull();
    expect(swipeOf(40, 38)).toBeNull();
    expect(swipeOf(40, 5)).toBe('R');
    expect(swipeOf(-40, 5)).toBe('L');
    expect(swipeOf(3, 40)).toBe('D');
    expect(swipeOf(3, -40)).toBe('U');
  });
});
