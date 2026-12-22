import { describe, expect, it } from 'vitest';
import {
  BLAST_MS,
  bombAt,
  crateDropAt,
  crystalAt,
  DROP_MS,
  FROST_MS,
  flameAt,
  KNOCKOUT_MS,
  knockoutAt,
  STONE_TICKS,
  stoneDropAt,
} from './motion.js';

describe('an explosion', () => {
  it('reaches further cells later and leaves them all as it ends', () => {
    expect(flameAt(0, 0)).not.toBeNull();
    expect(flameAt(10, 1)).toBeNull();
    for (const steps of [0, 2, 10]) {
      expect(flameAt(BLAST_MS - 1, steps)).not.toBeNull();
      expect(flameAt(BLAST_MS, steps)).toBeNull();
    }
  });

  it('is full for most of the time it hurts, and cools as it burns', () => {
    for (const steps of [0, 2, 5]) {
      let heat = 2;
      for (let age = 230; age < BLAST_MS * 0.62; age += 20) {
        const now = flameAt(age, steps);
        expect(now?.size).toBeGreaterThan(0.95);
        expect(now?.heat).toBeLessThanOrEqual(heat);
        heat = now?.heat ?? 0;
      }
    }
  });
});

describe('a bomb', () => {
  it('glows only when it is about to go off, and never goes inside out', () => {
    expect(bombAt(0.9, 2000).glow).toBe(0);
    for (let left = 1; left >= 0; left -= 0.01) {
      const { wide, tall, glow } = bombAt(left, (1 - left) * 2500);
      expect(wide).toBeGreaterThan(0.6);
      expect(tall).toBeGreaterThan(0.6);
      expect(glow).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('the ice of a frost', () => {
  it('grows outwards and has melted when its time is up', () => {
    expect(crystalAt(50, 0)).toBeGreaterThan(crystalAt(50, 1));
    expect(crystalAt(500, 2)).toBeCloseTo(1);
    expect(crystalAt(FROST_MS - 1, 0)).toBeLessThan(0.02);
    expect(crystalAt(FROST_MS, 0)).toBe(0);
  });
});

describe('a knocked out buddy', () => {
  it('leaves the grass and has vanished at the end', () => {
    expect(knockoutAt(0)).toEqual({ lift: 0, turn: 0, size: 1 });
    expect(knockoutAt(KNOCKOUT_MS / 2).lift).toBeGreaterThan(1);
    expect(knockoutAt(KNOCKOUT_MS).size).toBe(0);
  });
});

describe('what falls into the garden', () => {
  it('has every crate on the grass when the drop is over', () => {
    for (const order of [0, 0.5, 1]) {
      expect(crateDropAt(0, order)).toBeGreaterThan(2);
      expect(crateDropAt(DROP_MS, order)).toBeCloseTo(0);
    }
  });

  it('has a stone down as its ring lands', () => {
    expect(stoneDropAt(STONE_TICKS + 1)).toBeNull();
    expect(stoneDropAt(STONE_TICKS)).toBeGreaterThan(8);
    expect(stoneDropAt(0)).toBe(0);
    expect(stoneDropAt(-3)).toBe(0);
  });
});
