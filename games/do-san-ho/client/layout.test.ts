import { describe, expect, it } from 'vitest';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { boardOf, cellAt, roomOf, towards } from './layout.js';
import { crust, drop, grow, OPENING, waveAt } from './motion.js';

describe('the board', () => {
  it('is centred, and a point near a cell is in it', () => {
    ALL.forEach((_, n) => {
      const board = boardOf(levelAt(n));
      board.spots.forEach((s, i) => {
        expect(Math.abs(s.x)).toBeLessThan(board.half.x);
        expect(Math.abs(s.z)).toBeLessThan(board.half.z);
        expect(cellAt(board, s.x + 0.4, s.z - 0.4)).toBe(i);
      });
    });
  });

  it('has cells big enough for a finger on a phone', () => {
    for (const [w, h] of [
      [390, 844],
      [844, 390],
      [360, 640],
    ] as const) {
      const room = roomOf(w, h);
      ALL.forEach((_, n) => {
        const { half } = boardOf(levelAt(n));
        const px = Math.min(
          (room.right - room.left) / half.x,
          (room.bottom - room.top) / half.z / 0.9,
        );
        expect(px * 0.866).toBeGreaterThan(w === 360 ? 36 : 38);
      });
    }
  });

  it('is walked with the arrow keys', () => {
    const board = boardOf(levelAt(9));
    const right = towards(board, 0, 1, 0);
    expect(board.spots[right]?.z).toBe(board.spots[0]?.z);
    expect(towards(board, 0, 0, -1)).toBe(0);
  });
});

describe('motion', () => {
  it('starts and ends where it should', () => {
    expect(crust(-1)).toBe(1);
    expect(crust(0.5)).toBe(0);
    expect(grow(0)).toBe(0);
    expect(grow(OPENING)).toBeCloseTo(1, 1);
    expect(drop(0)).toBe(1);
    expect(drop(0.6)).toBe(0);
    expect(waveAt(3)).toBeGreaterThan(waveAt(2));
  });
});
