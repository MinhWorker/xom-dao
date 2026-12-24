import { describe, expect, it } from 'vitest';
import { readLevel, writeLevel } from './level.js';
import { LEVELS } from './levels.js';
import { find, HIDDEN, type Known, SAFE, solve } from './logic.js';
import { ALL } from './model.js';

const start = (written: string) => {
  const level = readLevel(written);
  const known: Known[] = level.cells.map((c) => (c.open ? SAFE : HIDDEN));
  return { level, known };
};

describe('creatures', () => {
  it('count where they look', () => {
    // A crab its row, a fish to its left, a jellyfish two steps around.
    const { level } = start('*o*c*/o*oo/**y*j');
    const count = (kind: string) => level.counts[level.cells.findIndex((c) => c.kind === kind)];
    expect(count('crab')).toBe(3);
    expect(count('fish')).toBe(2);
    expect(count('jelly')).toBe(2);
  });

  it('are written as they are read', () => {
    for (const { written } of ALL) expect(writeLevel(readLevel(written).cells)).toBe(written);
  });

  it('tell more when they say how urchins lie', () => {
    // Three around it, one known: side by side leaves less than any three would.
    const row = start('.**./oBo/.oo');
    const found = find(row.level, row.known, { most: 'one' });
    expect(found.every((f) => f.urchin === (row.level.cells[f.cells[0] ?? 0]?.kind === null))).toBe(
      true,
    );
  });
});

describe('the levels', () => {
  const all = ALL.map((l, i) => [i + 1, l.zone, l.written] as const);

  it('are sixty different ones', () => {
    expect(Object.values(LEVELS).map((list) => list.length)).toEqual([10, 10, 10, 10, 10, 10]);
    expect(new Set(ALL.map((l) => l.written)).size).toBe(60);
  });

  it.each(all)('level %i (water %i) never needs a guess', (_, zone, written) => {
    const level = readLevel(written);
    const { solved, steps } = solve(level, { most: zone < 5 ? 'two' : 'try' });
    expect(solved).toBe(true);
    for (const { cells, urchin } of steps)
      for (const i of cells) expect(level.cells[i]?.kind === null).toBe(urchin);
  });
});
