import { describe, expect, it } from 'vitest';
import { LEVELS } from '../server/game/levels.js';
import { CORNER, layoutOf, RING } from './layout.js';

const SCREENS = [
  [360, 640],
  [390, 844],
  [430, 932],
  [820, 1180],
  [667, 375],
  [844, 390],
  [932, 430],
  [1180, 820],
  [1366, 768],
  [1920, 1080],
] as const;

describe('the layout', () => {
  it.each(SCREENS)('has room for every level on %i×%i', (w, h) => {
    for (const level of LEVELS) {
      const { board, cell, hud } = layoutOf(w, h, level.w, level.h);
      const ring = cell * RING - 0.01;
      const [l, t] = [board.x - ring, board.y - ring];
      const [r, b] = [board.x + board.w + ring, board.y + board.h + ring];
      expect(cell).toBeGreaterThan(30);
      expect(Math.min(l, t)).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(w);
      expect(b).toBeLessThanOrEqual(h);
      expect(r <= w - CORNER.w || t >= CORNER.h).toBe(true);
      for (const box of hud)
        expect(r <= box.x || l >= box.x + box.w || b <= box.y || t >= box.y + box.h).toBe(true);
    }
  });
});
