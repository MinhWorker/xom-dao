import { describe, expect, it } from 'vitest';
import { readLevel } from '../server/game/level.js';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { solve } from './solver.js';

describe('solve', () => {
  it('finds every way when the numbers leave more than one', () => {
    const level = readLevel({
      board: ['..', '..'],
      pieces: ['I2 a 0 0 0 0'],
      smudged: ['r0a', 'r1a'],
    });
    expect(solve(level, 9)).toEqual([[[0, 0, 0]], [[0, 1, 0]]]);
  });

  it.each(ALL.map((_, i) => i))('level %i has one solution, the one it says', (i) => {
    const level = levelAt(i);
    expect(solve(level)).toEqual([level.pieces.map((p) => p.home)]);
  });
});
