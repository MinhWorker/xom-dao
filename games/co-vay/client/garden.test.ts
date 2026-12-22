import { expect, it } from 'vitest';
import { type Island, raked, shore } from './garden.js';

const BOARD: Island = { x: 100, y: 100, halfW: 50, halfH: 40, r: 0 };
const BOWL: Island = { x: 300, y: 100, halfW: 0, halfH: 0, r: 20 };

it('measures to the nearest thing on the ground', () => {
  expect(shore([BOARD, BOWL], 100, 100)).toBe(0);
  expect(shore([BOARD, BOWL], 170, 100)).toBe(20);
  expect(shore([BOARD, BOWL], 270, 100)).toBe(10);
});

it('rakes rings near them and level furrows far off', () => {
  const ring = raked([BOWL], 325, 100, 10);
  expect(raked([BOWL], 275, 100, 10)).toBeCloseTo(ring);
  expect(raked([BOWL], 600, 57, 10)).toBeCloseTo(raked([BOWL], 700, 57, 10));
  for (let x = 0; x < 400; x += 7) {
    const h = raked([BOARD, BOWL], x, 30, 10);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(1);
  }
});
