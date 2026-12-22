import { describe, expect, it } from 'vitest';
import { carry, drop, ease, felled, hop, knocked, leap, moveMs, spring } from './motion.js';

const A = { x: -3.5, y: 0, z: 2.5 };
const B = { x: 2.5, y: 0, z: -3.5 };
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('a move', () => {
  it('starts and ends on its squares, standing on the wood', () => {
    for (const kind of ['p', 'n', 'b', 'q']) {
      expect(carry(kind, A, B, 0)).toEqual(A);
      const end = carry(kind, A, B, 1);
      expect(end.x).toBeCloseTo(B.x);
      expect(end.y).toBeCloseTo(0);
      expect(end.z).toBeCloseTo(B.z);
    }
  });

  it('never goes under the board or back on its way', () => {
    let last = A.x;
    for (const t of steps) {
      const spot = carry('q', A, B, t);
      expect(spot.y).toBeGreaterThanOrEqual(-1e-9);
      expect(spot.x).toBeGreaterThanOrEqual(last - 1e-9);
      last = spot.x;
    }
  });

  it('takes a knight over the pieces and slides the others low', () => {
    const top = (kind: string) => Math.max(...steps.map((t) => carry(kind, A, B, t).y));
    expect(top('n')).toBeGreaterThan(1);
    expect(top('q')).toBeLessThan(0.4);
  });

  it('takes longer for a longer way, within bounds', () => {
    const near = moveMs('r', A, { ...A, x: A.x + 1 });
    const far = moveMs('r', A, { ...A, x: A.x + 7 });
    expect(near).toBeLessThan(far);
    expect(far).toBeLessThanOrEqual(430);
  });
});

describe('a castling rook', () => {
  it('clears the king and lands on its square', () => {
    const from = { x: 3.5, y: 0, z: 3.5 };
    const to = { x: 1.5, y: 0, z: 3.5 };
    expect(Math.max(...steps.map((t) => leap(from, to, t).y))).toBeGreaterThan(1.4);
    expect(leap(from, to, 1).x).toBeCloseTo(1.5);
    expect(leap(from, to, 1).y).toBeCloseTo(0);
  });
});

describe('a knocked piece', () => {
  it('reaches the tray upright', () => {
    expect(knocked(0, 2)).toEqual({ along: 0, up: 0, turn: 0 });
    const end = knocked(1, 2);
    expect(end.along).toBeCloseTo(1);
    expect(end.up).toBeCloseTo(0);
    expect(end.turn).toBeCloseTo(2);
  });
});

describe('a felled king', () => {
  it('teeters, falls and comes to rest on its side', () => {
    expect(felled(0)).toBeCloseTo(0);
    expect(felled(0.15)).toBeGreaterThan(0.05);
    expect(felled(0.3)).toBeCloseTo(0);
    expect(felled(0.74)).toBeCloseTo(1);
    expect(felled(1)).toBeCloseTo(1);
    for (const t of steps) expect(felled(t)).toBeLessThanOrEqual(1 + 1e-9);
  });
});

describe('the easings', () => {
  it('begin at the start, end at the end and have no jump', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(spring(0)).toBeCloseTo(0);
    expect(spring(1)).toBe(1);
    expect(drop(0)).toBe(1);
    expect(drop(1)).toBeCloseTo(0);
    expect(hop(0)).toBe(0);
    expect(hop(1)).toBe(0);
    for (const curve of [ease, spring, drop, felled, hop])
      for (const t of steps.slice(1))
        expect(Math.abs(curve(t) - curve(t - 0.01))).toBeLessThan(0.09);
  });
});
