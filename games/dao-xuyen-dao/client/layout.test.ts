import { describe, expect, it } from 'vitest';
import { WIDTH } from '../server/game/tuning.js';
import { campLook, diveLook, layoutOf } from './layout.js';
import { Drag, Keys, wayTo } from './steer.js';

const WINDOWS = [
  [320, 568],
  [390, 844],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [2560, 1080],
] as const;

describe('the layout', () => {
  it.each(WINDOWS)('fits %i by %i', (w, h) => {
    const layout = layoutOf(w, h);
    const { cell, panel, free } = layout;
    expect(panel.x + panel.w).toBeLessThanOrEqual(w);
    expect(panel.y + panel.h).toBeLessThanOrEqual(h);
    expect(panel.w).toBeGreaterThanOrEqual(300);
    // Enough ground is in view to choose a way.
    expect(w / cell).toBeGreaterThanOrEqual(8);
    expect(h / cell).toBeGreaterThanOrEqual(8);
    const camp = campLook(layout);
    expect(camp.ax).toBeGreaterThan(free.x);
    expect(camp.ax).toBeLessThan(free.x + free.w);
  });

  it.each(WINDOWS)('keeps the digger in view on %i by %i', (w, h) => {
    const layout = layoutOf(w, h);
    for (let x = 0; x < WIDTH; x++) {
      const { cx, ax } = diveLook(layout, w, h, x, 20);
      const px = ax + (x + 0.5 - cx) * layout.cell;
      expect(px).toBeGreaterThan(0);
      expect(px).toBeLessThan(w);
    }
  });
});

describe('steering', () => {
  it('knows the eight ways', () => {
    const ways = [
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
    ] as const;
    ways.forEach(([dx, dy], i) => {
      expect(wayTo(dx, dy)).toBe(i + 1);
    });
    expect(wayTo(0.3, 1)).toBe(5);
  });

  it('follows a finger that turns without lifting', () => {
    const drag = new Drag();
    drag.start(100, 100);
    expect(drag.move(104, 106)).toBeNull();
    expect(drag.move(102, 180)).toBe(5);
    expect(drag.move(170, 182)).toBe(3);
  });

  it('joins two keys into a slant and goes back when one is let go', () => {
    const keys = new Keys();
    expect(keys.press('ArrowDown', true)).toBe(5);
    expect(keys.press('KeyD', true)).toBe(4);
    expect(keys.press('KeyD', false)).toBe(5);
    expect(keys.press('ArrowDown', false)).toBeNull();
  });
});
