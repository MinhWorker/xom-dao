import { describe, expect, it } from 'vitest';
import { MAP } from '../server/game/content.js';
import { MOST_POINTS } from '../server/game/model.js';
import { layoutOf, toMap, toScreen } from './layout.js';
import { packed } from './stroke.js';

const WINDOWS = [
  [1280, 720],
  [844, 390],
  [640, 360],
  [390, 844],
  [768, 1024],
] as const;

describe('layout', () => {
  it('shows the whole floor and finds a touch again', () => {
    for (const [w, h] of WINDOWS) {
      const layout = layoutOf(w, h);
      for (const [x, y] of [
        [0, 0],
        [MAP.w, MAP.h],
        [84, 320],
        [900, 100],
      ] as const) {
        const at = toScreen(layout, x, y);
        expect(at.x >= 0 && at.x <= w && at.y >= 0 && at.y <= h).toBe(true);
        const back = toMap(layout, at.x, at.y);
        expect(back.x).toBeCloseTo(x, 6);
        expect(back.y).toBeCloseTo(y, 6);
      }
    }
  });

  it('puts the nest at the bottom of a tall window', () => {
    expect(toScreen(layoutOf(390, 844), 84, 320).y).toBeGreaterThan(700);
  });
});

describe('strokes', () => {
  it('are sent short and whole, with both ends', () => {
    const long: number[] = [];
    for (let i = 0; i < 900; i++) long.push(84 + i, 320 + Math.sin(i / 9) * 90);
    const pts = packed(long);
    expect(pts.length).toBeLessThanOrEqual(MOST_POINTS * 2);
    expect(pts.every(Number.isInteger)).toBe(true);
    expect(pts.slice(0, 2)).toEqual([84, 320]);
    expect(pts.at(-2)).toBe(Math.round(long.at(-2) as number));
  });
});
