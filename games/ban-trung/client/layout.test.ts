import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import { WIDTH } from '../server/game/model.js';
import { HEIGHT, LIP, layoutOf, toBox, toScreen } from './layout.js';
import { alongPath, spring } from './motion.js';

describe('layoutOf', () => {
  it.each([
    [1280, 720],
    [844, 390],
    [667, 331],
    [640, 360],
    [500, 900],
  ])('fits the whole box in a %i×%i window', (width, height) => {
    const layout = layoutOf(width, height);
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.top).toBeGreaterThanOrEqual(0);
    expect(layout.left + WIDTH * layout.unit).toBeLessThanOrEqual(width);
    expect(layout.top + HEIGHT * layout.unit).toBeLessThanOrEqual(height + 0.001);
    const clear =
      layout.left + WIDTH * layout.unit <= width - HUB_CORNER.width ||
      layout.top - LIP * layout.unit >= HUB_CORNER.height;
    expect(clear).toBe(true);
  });

  it('turns points of the window into eggs and back', () => {
    const layout = layoutOf(844, 390);
    const at = toScreen(layout, 3, 4);
    const back = toBox(layout, at.x, at.y);
    expect(back.x).toBeCloseTo(3);
    expect(back.y).toBeCloseTo(4);
  });
});

describe('motion', () => {
  it('settles a knocked egg, even over a slow frame', () => {
    const egg = { dx: 0.3, dy: -0.2, vx: 4, vy: 0 };
    for (let i = 0; i < 8; i++) spring(egg, 0.25);
    expect(Math.hypot(egg.dx, egg.dy)).toBeLessThan(0.001);
  });

  it('brings the recoiling gun back at any frame rate', () => {
    for (const dt of [1 / 120, 1 / 60, 0.1, 0.25]) {
      const gun = { dx: 0, dy: 0.05, vx: 0, vy: 5.2 };
      for (let t = 0; t < 2; t += dt) {
        spring(gun, dt, 420, 24);
        expect(Math.abs(gun.dy)).toBeLessThan(0.5);
      }
      expect(Math.abs(gun.dy)).toBeLessThan(0.001);
    }
  });

  it('walks a bent path and stops at its end', () => {
    const path = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 4 },
    ];
    expect(alongPath(path, 5)).toEqual({ x: 3, y: 2, total: 7 });
    expect(alongPath(path, 99)).toEqual({ x: 3, y: 4, total: 7 });
  });
});
