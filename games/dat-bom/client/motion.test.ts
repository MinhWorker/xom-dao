import { describe, expect, it } from 'vitest';
import {
  BLAST_MS,
  bombAt,
  crateDropAt,
  DROP_MS,
  flameAt,
  KNOCKOUT_MS,
  knockoutAt,
  wobble,
} from './motion.js';

describe('the fire', () => {
  it('reaches further cells later and leaves them all as the explosion ends', () => {
    expect(flameAt(0, 0)).not.toBeNull();
    expect(flameAt(10, 1)).toBeNull();
    expect(flameAt(70, 2)).not.toBeNull();
    for (const steps of [0, 1, 2]) {
      expect(flameAt(BLAST_MS - 1, steps)).not.toBeNull();
      expect(flameAt(BLAST_MS, steps)).toBeNull();
    }
  });

  it('is full for most of the time it hurts, and cools as it burns', () => {
    for (const steps of [0, 1, 2]) {
      for (let age = 200; age < BLAST_MS * 0.66; age += 20)
        expect(flameAt(age, steps)?.size).toBeGreaterThan(0.95);
      let heat = 2;
      for (let age = 70; age < BLAST_MS; age += 20) {
        const now = flameAt(age, steps)?.heat ?? 0;
        expect(now).toBeLessThanOrEqual(heat);
        heat = now;
      }
      expect(heat).toBeGreaterThan(0);
    }
  });
});

describe('a bomb', () => {
  it('only glows and swells when it is about to go off', () => {
    expect(bombAt(0.6, 1000).glow).toBe(0);
    expect(bombAt(0, 2500).wide).toBeGreaterThan(1.1);
  });

  it('moves without jumps from frame to frame', () => {
    let last = bombAt(1, 0);
    for (let ms = 4; ms <= 2500; ms += 4) {
      const now = bombAt(1 - ms / 2500, ms);
      expect(Math.abs(now.wide - last.wide)).toBeLessThan(0.03);
      expect(Math.abs(now.glow - last.glow)).toBeLessThan(0.12);
      last = now;
    }
  });
});

describe('the rest', () => {
  it('drops every crate from above and leaves it on the floor', () => {
    for (const order of [0, 0.4, 1]) {
      expect(crateDropAt(0, order)).toBeGreaterThan(2);
      expect(crateDropAt(DROP_MS, order)).toBeCloseTo(0);
      expect(crateDropAt(DROP_MS * 5, order)).toBeCloseTo(0);
    }
  });

  it('throws a knocked out player up, then they are gone', () => {
    expect(knockoutAt(0)).toEqual({ lift: 0, turn: 0, size: 1 });
    expect(knockoutAt(KNOCKOUT_MS / 2).lift).toBeGreaterThan(1);
    expect(knockoutAt(KNOCKOUT_MS).size).toBe(0);
  });

  it('keeps the camera wobble within bounds', () => {
    for (let ms = 0; ms < 5000; ms += 7) expect(Math.abs(wobble(ms, 1))).toBeLessThanOrEqual(1);
  });
});
