import { describe, expect, it } from 'vitest';
import {
  BURST_MS,
  castAt,
  FLY_MS,
  floatAt,
  follow,
  REEL_MS,
  RELEASE_MS,
  reelAt,
  rodAt,
} from './motion.js';

describe('motion', () => {
  it('leaves the rod in a cast and meets the water at its end', () => {
    expect(castAt(RELEASE_MS - 1)).toBeNull();
    expect(castAt(RELEASE_MS)).toEqual({ along: 0, high: 0 });
    expect(castAt(FLY_MS)).toEqual({ along: 1, high: 0 });
    expect(castAt(FLY_MS + 400)?.along).toBe(1);
  });

  it('starts a catch in the water and ends it at the angler', () => {
    expect(reelAt(BURST_MS, true)).toEqual({ along: 0, high: 0 });
    expect(reelAt(REEL_MS, true)).toEqual({ along: 1, high: 0 });
    let last = 0;
    for (let ms = BURST_MS; ms <= REEL_MS; ms += 20) {
      const { along } = reelAt(ms, true);
      expect(along).toBeGreaterThanOrEqual(last);
      last = along;
    }
    expect(reelAt(REEL_MS, false).along).toBe(1);
  });

  it('holds the rod without jumps through each phase', () => {
    for (const phase of ['idle', 'fly', 'wait', 'reel'] as const)
      for (let ms = 0; ms < 1200; ms += 4) {
        const step = rodAt(phase, ms + 4, true).lift - rodAt(phase, ms, true).lift;
        expect(Math.abs(step)).toBeLessThan(0.2);
      }
  });

  it('drags the float under on a bite and brings it back after', () => {
    expect(floatAt('bite', 300, false)).toBeLessThan(-0.1);
    expect(Math.abs(floatAt('wait', 5000, false))).toBeLessThan(0.02);
  });

  it('eases as far in one long frame as in two short ones', () => {
    const two = 1 - (1 - follow(8, 0.05)) ** 2;
    expect(follow(8, 0.1)).toBeCloseTo(two, 10);
  });
});
