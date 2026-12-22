import { describe, expect, it } from 'vitest';
import { backOut, dealAt, flipAt, glideAt, knockedAt, shuffleAt, turnTo } from './motion.js';

describe('motion', () => {
  it('starts and ends every flight on the mat', () => {
    for (const at of [dealAt, glideAt]) {
      expect(at(0).along).toBeCloseTo(0);
      expect(at(1).along).toBeCloseTo(1);
      expect(at(0).lift).toBeCloseTo(0);
      expect(at(1).lift).toBeCloseTo(0);
    }
    expect(dealAt(1).spin).toBeCloseTo(0);
    expect(backOut(0)).toBeCloseTo(0);
    expect(backOut(1)).toBe(1);
  });

  it('turns a card right over, flat at both ends and clear of the mat between', () => {
    for (const k of [0, 1]) {
      expect(flipAt(k).roll).toBe(k);
      expect(flipAt(k).lift).toBeCloseTo(0);
      expect(flipAt(k).bend).toBeCloseTo(0);
    }
    for (let k = 0.05; k < 1; k += 0.05) {
      const { roll, lift } = flipAt(k);
      expect(lift).toBeGreaterThan(Math.sin(Math.PI * roll) * 0.5);
    }
  });

  it('leaves knocked cards askew, but near their place and on the mat', () => {
    for (let i = 0; i < 13; i++) {
      expect(knockedAt(0, i).x).toBeCloseTo(0);
      expect(knockedAt(0, i).yaw).toBeCloseTo(0);
      const { x, z, yaw, lift } = knockedAt(1, i);
      expect(lift).toBeCloseTo(0);
      expect(Math.hypot(x, z)).toBeLessThan(0.15);
      expect(Math.abs(yaw)).toBeLessThan(0.25);
    }
  });

  it('riffles the deck back together', () => {
    for (let i = 1; i < 9; i++) {
      expect(shuffleAt(0, i).x).toBeCloseTo(0);
      expect(shuffleAt(1, i).x).toBeCloseTo(0);
    }
  });

  it('turns the short way round', () => {
    expect(turnTo(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.1);
  });
});
