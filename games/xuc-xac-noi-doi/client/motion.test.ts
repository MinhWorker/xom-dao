import { describe, expect, it } from 'vitest';
import { hopAt, loseAt, openAt, SHAKE_MS, SLAM, shakeAt, shakeOf } from './motion.js';

describe('the bowl', () => {
  it('comes from away, is up while shaken and ends flat on the table', () => {
    expect(shakeAt(0)).toMatchObject({ come: 0, lift: 0 });
    expect(shakeAt(0.4).lift).toBeGreaterThan(0.4);
    for (const k of [SLAM, 1]) {
      const at = shakeAt(k);
      expect(at.come).toBe(1);
      expect(at.lift).toBeCloseTo(0);
      expect(at.side).toBeCloseTo(0);
      expect(at.tilt).toBeCloseTo(0);
    }
    expect(shakeAt(1).squash).toBeCloseTo(0);
  });

  it('is lifted before it is carried away', () => {
    expect(openAt(0)).toEqual({ tilt: 0, lift: 0, away: 0 });
    expect(openAt(0.2).away).toBe(0);
    expect(openAt(0.2).lift).toBeGreaterThan(0.6);
    expect(openAt(1).away).toBe(1);
  });
});

describe('the dice', () => {
  it('hop and come back down', () => {
    expect(hopAt(0).lift).toBeCloseTo(0);
    expect(hopAt(0.5).lift).toBeGreaterThan(0.9);
    expect(hopAt(1).lift).toBeCloseTo(0);
  });

  it('are flicked all the way off once they jump', () => {
    expect(loseAt(0.25).along).toBe(0);
    expect(loseAt(1).along).toBe(1);
  });
});

it('stops shaking', () => {
  expect(shakeOf(SHAKE_MS)).toBe(0);
});
