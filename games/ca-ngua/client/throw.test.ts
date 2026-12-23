import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DIE, DRUM_R, FACES, faceUp, LONGEST, throwDie } from './throw.js';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('a throw', () => {
  it('ends flat on the drum with the value rolled on top, from any side', () => {
    const place = new Vector3();
    const turn = new Quaternion();
    for (let seed = 1; seed <= 60; seed++) {
      const value = 1 + (seed % 6);
      const from = new Vector3(Math.cos(seed) * 2.2, 2.8, Math.sin(seed) * 2.2);
      const t = throwDie(value, from, seeded(seed * 7919));
      expect(t.ms).toBeLessThanOrEqual(LONGEST);
      expect(t.ms).toBeGreaterThan(500);
      expect(t.hits.length).toBeGreaterThan(1);
      t.at(t.ms, place, turn);
      expect(place.y).toBeCloseTo(DIE / 2, 3);
      expect(Math.hypot(place.x, place.z)).toBeLessThan(DRUM_R - DIE / 2);
      expect((FACES[value] as Vector3).clone().applyQuaternion(turn).y).toBeCloseTo(1, 3);
    }
  });

  it('never jumps or sinks into the drum', () => {
    const place = new Vector3();
    const turn = new Quaternion();
    const last = new Vector3();
    const corner = new Vector3();
    for (let seed = 1; seed <= 20; seed++) {
      const t = throwDie(1 + (seed % 6), new Vector3(1.8, 2.8, 1), seeded(seed * 104729));
      for (let ms = 0; ms <= t.ms; ms += 8) {
        t.at(ms, place, turn);
        if (ms) expect(place.distanceTo(last)).toBeLessThan(0.35);
        last.copy(place);
        for (const x of [-1, 1])
          for (const y of [-1, 1])
            for (const z of [-1, 1]) {
              corner.set(x, y, z).multiplyScalar(0.36).applyQuaternion(turn);
              expect(place.y + corner.y).toBeGreaterThan(-0.06);
            }
      }
    }
  });

  it('shows each value on top at rest', () => {
    for (let v = 1; v <= 6; v++)
      expect((FACES[v] as Vector3).clone().applyQuaternion(faceUp(v, 0.7)).y).toBeCloseTo(1);
  });
});
