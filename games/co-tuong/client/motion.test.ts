import { describe, expect, it } from 'vitest';
import {
  axes,
  drop,
  ease,
  felled,
  flung,
  gaitOf,
  hop,
  moveMs,
  RECOIL,
  type Spot,
  spring,
  travel,
} from './motion.js';

const A = { x: -3, y: 0, z: 2.5 };
const B = { x: -3, y: 0, z: -4.5 };
const steps = Array.from({ length: 101 }, (_, i) => i / 100);
const WAYS = [
  ['r', A, B],
  ['c', A, B],
  ['n', A, { x: -2, y: 0, z: 0.5 }],
  ['b', A, { x: -1, y: 0, z: 0.5 }],
  ['a', A, { x: -2, y: 0, z: 1.5 }],
  ['p', A, { x: -3, y: 0, z: 1.5 }],
] as const;

describe('a move', () => {
  it('starts and ends on its points, lying on the wood, and never goes under it', () => {
    for (const [kind, from, to] of WAYS)
      for (const takes of [false, true]) {
        const gait = gaitOf(kind, takes);
        const start = travel(gait, from, to, 0, takes);
        const end = travel(gait, from, to, 1, takes);
        for (const axis of ['x', 'y', 'z'] as const) {
          expect(start[axis]).toBeCloseTo(from[axis]);
          expect(end[axis]).toBeCloseTo(to[axis]);
        }
        for (const t of steps)
          expect(travel(gait, from, to, t, takes).y).toBeGreaterThanOrEqual(-1e-9);
      }
  });

  it('has no jump in it', () => {
    for (const [kind, from, to] of WAYS)
      for (const takes of [false, true]) {
        const gait = gaitOf(kind, takes);
        const way = Math.hypot(to.x - from.x, to.z - from.z);
        for (const t of steps.slice(1)) {
          const [p, q] = [t - 0.01, t].map((k) => travel(gait, from, to, k, takes)) as [Spot, Spot];
          expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(0.04 * way + 0.08);
        }
      }
  });

  it('rolls a cannon back, then fires it over its screen', () => {
    expect(gaitOf('c', false)).toBe('carry');
    expect(gaitOf('c', true)).toBe('shot');
    expect(travel('shot', A, B, RECOIL, true).z).toBeGreaterThan(A.z);
    expect(travel('shot', A, B, 0.6, true).y).toBeGreaterThan(1);
  });

  it('takes a horse along the long side first, and an elephant through its middle point', () => {
    const early = travel('gallop', A, { x: -2, y: 0, z: 0.5 }, 0.4);
    expect((A.z - early.z) / 2).toBeGreaterThan(early.x - A.x + 0.1);
    const middle = travel('bound', A, { x: -1, y: 0, z: 0.5 }, 0.5);
    expect(middle).toEqual({ x: -2, y: 0, z: 1.5 });
  });

  it('takes longer for a longer way', () => {
    expect(moveMs('rush', A, B)).toBeGreaterThan(moveMs('rush', A, { ...A, z: 1.5 }));
    expect(moveMs('rush', A, B)).toBeLessThan(moveMs('carry', A, B));
  });
});

describe('a turned disc', () => {
  const dot = (a: Spot, b: Spot) => a.x * b.x + a.y * b.y + a.z * b.z;

  it('keeps its axes square to each other', () => {
    for (const angle of [0, 0.7, 2, 4])
      for (const yaw of [0, 1, 2.5]) {
        const { u, v, n } = axes(angle, yaw);
        for (const [a, b] of [
          [u, v],
          [v, n],
          [n, u],
        ] as const)
          expect(dot(a, b)).toBeCloseTo(0);
        for (const a of [u, v, n]) expect(dot(a, a)).toBeCloseTo(1);
      }
  });

  it('faces up at rest, down after half a turn and up again after a whole one', () => {
    expect(axes(0, 1).n.y).toBeCloseTo(1);
    expect(axes(Math.PI, 1).n.y).toBeCloseTo(-1);
    const { u, v } = axes(Math.PI * 2, 1);
    expect(u.x).toBeCloseTo(1);
    expect(v.z).toBeCloseTo(1);
  });
});

describe('a taken piece', () => {
  it('reaches the tray face up', () => {
    expect(flung(0, 2)).toEqual({ along: 0, up: 0, turn: 0 });
    const end = flung(1, 2);
    expect(end.along).toBeCloseTo(1);
    expect(end.up).toBeCloseTo(0);
    expect(end.turn).toBeCloseTo(2);
  });
});

describe('a beaten general', () => {
  it('is tossed over and comes to rest on his face', () => {
    expect(felled(0)).toMatchObject({ y: 0, angle: 0 });
    const end = felled(1);
    expect(end.y).toBeCloseTo(0);
    expect(axes(end.angle, end.yaw).n.y).toBeCloseTo(-1);
  });

  it('has no jump in it', () => {
    for (const t of steps.slice(1)) {
      expect(Math.abs(felled(t).y - felled(t - 0.01).y)).toBeLessThan(0.13);
      expect(Math.abs(felled(t).angle - felled(t - 0.01).angle)).toBeLessThan(0.3);
    }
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
    for (const curve of [ease, spring, drop, hop])
      for (const t of steps.slice(1))
        expect(Math.abs(curve(t) - curve(t - 0.01))).toBeLessThan(0.09);
  });
});
