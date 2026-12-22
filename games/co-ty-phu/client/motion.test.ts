import { describe, expect, it } from 'vitest';
import { BUILD_LANDS, DIE_LANDS, dieAt, dropAt, hopAt, Spring } from './motion.js';

const steps = Array.from({ length: 501 }, (_, k) => k / 500);

/** The largest change of `read` between two neighbouring steps. */
const jolt = (read: (k: number) => number) =>
  Math.max(...steps.slice(1).map((k, i) => Math.abs(read(k) - read(steps[i] as number))));

describe('a thrown die', () => {
  it('touches the board flat at each landing and rests at its place', () => {
    for (const k of DIE_LANDS) {
      expect(dieAt(k).height).toBeCloseTo(0);
      expect(dieAt(k).turns % 1).toBeCloseTo(0);
    }
    expect(dieAt(1)).toEqual({ height: 0, travel: 1, turns: 0 });
  });

  it('never jumps, sinks or rolls back', () => {
    expect(jolt((k) => dieAt(k).height)).toBeLessThan(0.05);
    expect(jolt((k) => dieAt(k).turns)).toBeLessThan(0.05);
    for (const [i, k] of steps.slice(1).entries()) {
      const was = dieAt(steps[i] as number);
      expect(dieAt(k).height).toBeGreaterThanOrEqual(0);
      expect(dieAt(k).travel).toBeGreaterThanOrEqual(was.travel);
      expect(dieAt(k).turns).toBeLessThanOrEqual(was.turns);
    }
  });
});

describe('a hop', () => {
  it('starts and ends on the board at its own height', () => {
    for (const u of [0, 1]) {
      expect(hopAt(u).lift).toBeCloseTo(0);
      expect(hopAt(u).lean).toBeCloseTo(0);
      expect(hopAt(u).stretch).toBeCloseTo(1);
    }
    expect([hopAt(0).along, hopAt(1).along]).toEqual([0, 1]);
  });

  it('changes smoothly', () => {
    for (const part of ['along', 'lift', 'lean', 'stretch'] as const)
      expect(jolt((u) => hopAt(u)[part])).toBeLessThan(0.03);
  });
});

describe('a dropped building', () => {
  it('lands when its sound plays and settles at its own height', () => {
    expect(dropAt(0).height).toBe(1);
    expect(dropAt(BUILD_LANDS).height).toBe(0);
    expect(dropAt(1).stretch).toBeCloseTo(1);
  });
});

describe('Spring', () => {
  const run = (dt: number, seconds: number) => {
    const s = new Spring(0);
    for (let t = 0; t < seconds - 1e-9; t += dt) s.to(1, 6, dt);
    return s.value;
  };

  it('moves the same at any frame rate', () => {
    expect(run(1 / 30, 0.5)).toBeCloseTo(run(1 / 120, 0.5), 5);
  });

  it('arrives without passing its target', () => {
    const s = new Spring(0);
    for (let k = 0; k < 300; k++) expect(s.to(1, 6, 1 / 60)).toBeLessThanOrEqual(1);
    expect(s.value).toBeCloseTo(1, 4);
  });
});
