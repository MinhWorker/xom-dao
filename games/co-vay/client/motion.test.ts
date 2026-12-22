import { describe, expect, it } from 'vitest';
import { carried, flung, hop, shiver, slam, spring } from './motion.js';

const TIMES = Array.from({ length: 101 }, (_, i) => i / 100);

describe('a stone coming down', () => {
  it('starts high and ends on the board', () => {
    expect(slam(0)).toBe(1);
    expect(slam(1)).toBe(0);
    for (const t of TIMES) expect(slam(t)).toBeGreaterThanOrEqual(0);
  });

  it('is carried from its bowl to over its point, then snaps down on it', () => {
    expect(carried(0)).toEqual({ along: 0, up: 0 });
    expect(carried(1).along).toBe(1);
    expect(carried(1).up).toBeCloseTo(0);
    expect(carried(0.78).along).toBeCloseTo(1);
    expect(carried(0.78).up).toBeGreaterThan(0.9);
    let before = 0;
    for (const t of TIMES) {
      const { along, up } = carried(t);
      expect(along).toBeGreaterThanOrEqual(before - 1e-9);
      expect(up).toBeGreaterThanOrEqual(-1e-9);
      before = along;
    }
  });
});

describe('a taken stone', () => {
  it('pops up before it goes, and lies flat at the end', () => {
    expect(flung(0.12, 2).along).toBe(0);
    expect(flung(0.12, 2).up).toBeGreaterThan(0.4);
    const end = flung(1, 2);
    expect(end.along).toBe(1);
    expect(end.up).toBeCloseTo(0);
    expect(end.turn).toBe(2);
  });
});

it('hops, shivers and springs end where they began or are bound', () => {
  expect([hop(0), hop(1), shiver(0), shiver(1)]).toEqual([0, 0, 0, 0]);
  expect(spring(0)).toBeCloseTo(0);
  expect(spring(1)).toBe(1);
  expect(Math.max(...TIMES.map(spring))).toBeLessThan(1.15);
});
