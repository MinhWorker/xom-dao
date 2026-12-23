import { describe, expect, it } from 'vitest';
import {
  flightAt,
  type Glide,
  glide,
  nearestTurn,
  pitchFor,
  rests,
  SINK_MS,
  shake,
  sinking,
} from './motion.js';

describe('motion', () => {
  it('glides to its goal without passing it, whatever the frame rate', () => {
    const ends = [1 / 120, 1 / 30, 0.2].map((dt) => {
      const g: Glide = { at: 0, speed: 0 };
      for (let t = 0; t < 0.4 - 1e-9; t += dt) {
        glide(g, 5, 9, dt);
        expect(g.at).toBeLessThanOrEqual(5);
      }
      return g.at;
    });
    for (const end of ends) expect(end).toBeCloseTo(ends[0] as number, 5);
    const g: Glide = { at: 0, speed: 0 };
    for (let i = 0; i < 120; i++) glide(g, 5, 9, 1 / 60);
    expect(rests(g, 5)).toBe(true);
  });

  it('turns the short way round', () => {
    expect(nearestTurn(Math.PI * 1.5, 0)).toBeCloseTo(Math.PI * 2);
    expect(nearestTurn(0.1, -Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
  });

  it('breaks a sinking ship and leaves its ends above water', () => {
    for (const size of [2, 3, 4, 5]) {
      let last = sinking(0, size);
      expect(last).toEqual({ bend: 0, drop: 0, roll: 0, char: 0 });
      for (let ms = 0; ms <= SINK_MS; ms += 40) {
        const now = sinking(ms, size);
        expect(now.drop).toBeGreaterThanOrEqual(last.drop);
        last = now;
      }
      expect(sinking(SINK_MS * 3, size)).toEqual(last);
      expect(Math.sin(last.bend) * (size / 2 - 0.1) + 0.15).toBeGreaterThan(last.drop + 0.05);
    }
  });

  it('flies a shell from muzzle to target, nose down at the end', () => {
    const f = { from: [0, 1, 0], to: [10, 0, 2], high: 5 } as const;
    expect(flightAt(f, 0).at).toEqual([0, 1, 0]);
    expect(flightAt(f, 1).at).toEqual([10, 0, 2]);
    expect(flightAt(f, 0.5).at[1]).toBeCloseTo(5.5);
    expect(flightAt(f, 0.05).speed[1]).toBeGreaterThan(0);
    expect(flightAt(f, 1).speed[1]).toBeLessThan(0);
  });

  it('shakes only for a moment', () => {
    expect(shake(601, 1)).toEqual([0, 0]);
    expect(shake(-1, 1)).toEqual([0, 0]);
    expect(Math.abs(shake(500, 1)[0])).toBeLessThan(0.1);
  });

  it('looks down more steeply in a tall window', () => {
    expect(pitchFor(390, 500)).toBeGreaterThan(pitchFor(830, 700));
    expect(pitchFor(2000, 700)).toBeCloseTo(0.96);
  });
});
