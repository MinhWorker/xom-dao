import { describe, expect, it } from 'vitest';
import { STEPS } from '../server/game/hex.js';
import { LEVELS } from '../server/game/levels.js';
import { angleOf, boardOf, cellAt, REACH, roomOf, spotOf, towards } from './layout.js';

describe('the board', () => {
  it.each([false, true])('has each neighbour where its side looks (tall: %s)', (tall) => {
    STEPS.forEach(([q, r], side) => {
      const { x, z } = spotOf(q, r, tall);
      expect(x).toBeCloseTo(2 * REACH * Math.cos(angleOf(side, tall)));
      expect(z).toBeCloseTo(2 * REACH * Math.sin(angleOf(side, tall)));
    });
  });

  it.each(LEVELS.map((level, i) => [i + 1, level] as const))(
    'of level %i is centred and lies along the window',
    (_, level) => {
      for (const tall of [false, true]) {
        const board = boardOf(level, tall);
        board.spots.forEach((s, i) => {
          expect(Math.abs(s.x)).toBeLessThan(board.half.x);
          expect(Math.abs(s.z)).toBeLessThan(board.half.z);
          expect(cellAt(board, s.x + 0.4, s.z - 0.4)).toBe(i);
        });
      }
    },
  );

  it('moves along the arrow keys', () => {
    const board = boardOf(LEVELS[8] as (typeof LEVELS)[number], false);
    const all = board.spots.map((_, i) => i);
    const right = towards(board, all, 0, 1, 0);
    expect(board.spots[right]?.x).toBeGreaterThan(board.spots[0]?.x ?? 0);
  });

  it('leaves room on every window', () => {
    for (const [w, h] of [
      [844, 390],
      [390, 844],
      [667, 375],
      [1920, 1080],
      [360, 640],
    ] as const) {
      const room = roomOf(w, h);
      expect(room.right - room.left).toBeGreaterThan(w * 0.55);
      expect(room.bottom - room.top).toBeGreaterThan(h * 0.55);
    }
  });
});
