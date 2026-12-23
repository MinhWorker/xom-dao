import { describe, expect, it } from 'vitest';
import { between, Hand, type Pose } from './motion.js';

const pose = (x: number, more: Partial<Pose> = {}): Pose => ({
  x,
  y: 0,
  up: 0,
  turn: 0,
  lean: 0,
  ...more,
});

describe('Hand', () => {
  it('goes from step to step and stays at the last', () => {
    const hand = new Hand(pose(0));
    hand.move(100, [
      { ms: 100, to: pose(10), arc: 1 },
      { ms: 50, to: pose(20) },
    ]);
    expect(hand.at(100)).toEqual(pose(0));
    expect(hand.at(150).x).toBeCloseTo(5);
    expect(hand.at(150).up).toBeCloseTo(1);
    expect(hand.at(200)).toEqual(pose(10));
    expect(hand.busy(249)).toBe(true);
    expect(hand.busy(250)).toBe(false);
    expect(hand.at(999)).toEqual(pose(20));
  });

  it('takes up a new way from where it is, with no jump', () => {
    const hand = new Hand(pose(0));
    hand.move(0, [{ ms: 100, to: pose(10) }]);
    const there = hand.at(40);
    hand.move(40, [{ ms: 100, to: pose(-10) }]);
    expect(hand.at(40)).toEqual(there);
  });

  it('starts at once what follows a rest, not in the past', () => {
    const hand = new Hand(pose(0));
    hand.move(0, [{ ms: 10, to: pose(10) }]);
    hand.after(500, [{ ms: 100, to: pose(20) }]);
    expect(hand.at(500).x).toBe(10);
    expect(hand.at(550).x).toBeCloseTo(15);
  });

  it('joins a path and is on it by its end', () => {
    const hand = new Hand(pose(-50));
    hand.move(0, [{ ms: 200, join: 80, path: (t) => pose(100 * t) }]);
    expect(hand.at(1).x).toBeLessThan(-40);
    expect(hand.at(80).x).toBeCloseTo(40);
    expect(hand.at(200).x).toBeCloseTo(100);
  });
});

describe('between', () => {
  it('turns the short way round', () => {
    expect(between(pose(0, { turn: 3 }), pose(0, { turn: -3 }), 0.5).turn).toBeCloseTo(Math.PI);
  });
});
