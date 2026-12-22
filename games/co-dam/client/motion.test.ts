import { describe, expect, it } from 'vitest';
import {
  BUMP_MS,
  bumpAt,
  cheerAt,
  DROP_LANDS,
  DROP_MS,
  dropAt,
  flingAt,
  HOP_OVER,
  hopAt,
  slideAt,
  traySpot,
} from './motion.js';

const TURN = Math.PI * 2;

describe('moves', () => {
  it.each([
    ['step', (k: number) => slideAt(k, 1, 0.3)],
    ['jump', (k: number) => hopAt(k, 2, 0.3)],
    ['fling', (k: number) => flingAt(k)],
  ])('a %s starts where the piece is and ends flat on its square', (name, at) => {
    const [start, end] = [at(0), at(1)];
    expect(start.along).toBeCloseTo(0);
    expect(start.lift).toBeCloseTo(name === 'fling' ? 0 : 0.3);
    expect(end.along).toBeCloseTo(1);
    expect(end.lift).toBeCloseTo(0);
    expect(end.lean).toBeCloseTo(0);
    expect(Math.cos(end.flip)).toBeCloseTo(1);
  });

  it('goes forward all the way', () => {
    for (let i = 0; i < 50; i++)
      for (const at of [slideAt, hopAt])
        expect(at((i + 1) / 50, 3).along).toBeGreaterThanOrEqual(at(i / 50, 3).along);
  });

  it('clears a stacked king when it passes over it', () => {
    for (const far of [2, 4, 7]) expect(hopAt(HOP_OVER, far).lift).toBeGreaterThan(0.6);
    expect(hopAt(1, 2).flip).toBeCloseTo(TURN);
  });
});

it('a dropped piece falls, bounces low and lies still', () => {
  expect(dropAt(0, 5)).toBe(5);
  expect(dropAt(DROP_MS * DROP_LANDS, 5)).toBeCloseTo(0);
  expect(dropAt(DROP_MS * 0.65, 5)).toBeLessThan(0.6);
  expect(dropAt(DROP_MS, 5)).toBeCloseTo(0);
});

it('bumps and cheers end', () => {
  expect(bumpAt(BUMP_MS, 1)).toBe(0);
  expect(bumpAt(BUMP_MS / 2, 1)).toBeCloseTo(1);
  expect(cheerAt(3001, 0, 0)).toBe(0);
  for (let ms = 0; ms < 3000; ms += 50) expect(cheerAt(ms, 3, -3)).toBeGreaterThanOrEqual(0);
});

describe('trays', () => {
  it('hold a whole side apart, off the board', () => {
    for (const trays of ['beside', 'across'] as const) {
      const spots = [true, false].flatMap((near) =>
        Array.from({ length: 12 }, (_, n) => traySpot(n, near, trays)),
      );
      expect(new Set(spots.map((s) => `${s.x.toFixed(2)},${s.y},${s.z.toFixed(2)}`)).size).toBe(24);
      for (const s of spots) expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeGreaterThan(4.8);
    }
  });

  it('keep the near player on the near side', () => {
    expect(traySpot(0, true, 'beside').z).toBeGreaterThan(0);
    expect(traySpot(0, true, 'across').z).toBeGreaterThan(0);
    expect(traySpot(11, false, 'beside').z).toBeLessThan(0);
  });
});
