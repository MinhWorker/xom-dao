import { describe, expect, it } from 'vitest';
import { grow, newBoard, place } from '../server/game/board.js';
import type { Point } from '../server/game/model.js';
import { continues } from './present.js';

/** A Match after these marks, X first, the board growing as they reach its edges. */
const played = (marks: Point[], players: [string, string] = ['a', 'b']) => ({
  players,
  board: marks.reduce((b, p, i) => grow(place(b, p, i % 2 ? 'O' : 'X'), p), newBoard()),
});
const A = { x: 4, y: 4 };
const B = { x: 0, y: 3 };
const C = { x: 5, y: 5 };

describe('continues', () => {
  it('takes the same marks, and later ones, as the same Match', () => {
    expect(continues(played([]), played([]))).toBe(true);
    expect(continues(played([A]), played([A]))).toBe(true);
    expect(continues(played([A]), played([A, B, C]))).toBe(true);
  });

  it('knows a new Match by its marks or its sides', () => {
    expect(continues(played([A, B]), played([]))).toBe(false);
    expect(continues(played([A]), played([C, A]))).toBe(false);
    expect(continues(played([A]), played([A], ['b', 'a']))).toBe(false);
  });
});
