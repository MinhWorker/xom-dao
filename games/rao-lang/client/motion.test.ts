import { describe, expect, it } from 'vitest';
import { buildAt, headTo, hopAt, hopMs } from './motion.js';

describe('a hop', () => {
  it('goes from plot to plot and ends standing', () => {
    expect(hopAt(0, 1)).toMatchObject({ along: 0, lift: 0 });
    expect(hopAt(1, 1).along).toBe(1);
    expect(hopAt(1, 1).tall).toBeCloseTo(1, 1);
    expect(hopAt(0.47, 2).lift).toBeGreaterThan(0.9);
  });

  it('takes longer over another animal', () => {
    expect(hopMs(2)).toBeGreaterThan(hopMs(1));
  });
});

it('drives a fence into the ground', () => {
  expect(buildAt(0).lift).toBeGreaterThan(1);
  expect(buildAt(1)).toMatchObject({ lift: 0 });
  expect(buildAt(1).lean).toBeCloseTo(0, 5);
});

it('turns the short way round', () => {
  expect(headTo(3, -3)).toBeCloseTo(2 * Math.PI - 3);
  expect(headTo(0, -Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
});
