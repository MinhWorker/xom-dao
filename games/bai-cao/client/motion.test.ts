import { describe, expect, it } from 'vitest';
import {
  BREATHE_MS,
  breathe,
  chipsFor,
  dealAt,
  flipAt,
  foldAt,
  PEEL_FULL,
  PEEL_REACH,
  pushAt,
  shuffleAt,
  turnTo,
} from './motion.js';

describe('motion', () => {
  it('starts and ends every flight on the table', () => {
    for (const at of [dealAt, flipAt, pushAt]) {
      expect(at(0)).toMatchObject({ along: 0 });
      expect(at(0).lift).toBeCloseTo(0);
      expect(at(1).along).toBeCloseTo(1);
      expect(at(1).lift).toBeCloseTo(0);
    }
    expect(dealAt(1).spin).toBeCloseTo(0);
    expect(flipAt(1).roll).toBe(1);
  });

  it('folds a card further back the further it is pulled', () => {
    expect(foldAt(0)).toBe(PEEL_REACH);
    let last = PEEL_REACH;
    for (let pull = 0.05; pull <= PEEL_FULL; pull += 0.05) {
      const fold = foldAt(pull);
      expect(fold).toBeLessThan(last);
      last = fold;
    }
    expect(last).toBeGreaterThan(-PEEL_REACH);
  });

  it('squares the deck again after a shuffle', () => {
    for (let i = 1; i < 9; i++)
      for (const k of [0, 1]) {
        expect(shuffleAt(k, i).x).toBeCloseTo(0);
        expect(shuffleAt(k, i).lift).toBeCloseTo(0);
      }
    expect(Math.abs(shuffleAt(0.35, 1).x)).toBeGreaterThan(0.5);
  });

  it('turns the short way round', () => {
    expect(turnTo(0, Math.PI * 1.5)).toBeCloseTo(-Math.PI / 2);
    expect(turnTo(Math.PI, 0.1)).toBeCloseTo(0.1);
  });

  it('stacks more chips for a bigger bet and stops breathing', () => {
    expect([0, 5, 10, 20].map(chipsFor)).toEqual([0, 2, 3, 4]);
    expect(breathe(BREATHE_MS - 1)).toBeCloseTo(breathe(BREATHE_MS), 1);
  });
});
