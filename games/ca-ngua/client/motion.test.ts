import { describe, expect, it } from 'vitest';
import { PACE } from '../server/game/model.js';
import {
  dropAt,
  HOME_MS,
  headingOf,
  kickedAt,
  kickerAt,
  leapAt,
  type Pose,
  prance,
  rearAt,
  runAt,
  STRIKE_MS,
  standAt,
  standing,
  sulk,
  tremble,
  turnTo,
} from './motion.js';

const PATH = [
  { x: 0, z: 0 },
  { x: 1, z: 0 },
  { x: 1, z: 1 },
  { x: 1, z: 2 },
];

/** Standing square on the ground, whatever its place and heading. */
function atRest(p: Pose) {
  for (const v of [p.y, p.pitch, p.front, p.hind, p.nod, p.shake, p.tail])
    expect(v).toBeCloseTo(0, 5);
  expect(p.squash).toBeCloseTo(1, 5);
  expect(Math.cos(p.tumble)).toBeCloseTo(1, 5);
  expect(Math.cos(p.roll)).toBeCloseTo(1, 5);
}

describe('a run', () => {
  it('touches every square of its path, on the ground, and leaves none out', () => {
    for (const [i, at] of PATH.entries()) {
      const p = runAt(PATH, 0, i * PACE.step);
      expect(p.x).toBeCloseTo(at.x);
      expect(p.z).toBeCloseTo(at.z);
      expect(p.y).toBeCloseTo(0);
    }
    expect(runAt(PATH, 0, PACE.step * 1.5).y).toBeGreaterThan(0.2);
  });

  it('looks the way it goes, the short way round a corner', () => {
    const last = runAt(PATH, 0, PACE.step * 2.9);
    expect(last.yaw).toBeCloseTo(-Math.PI / 2);
    expect(turnTo(3, -3)).toBeCloseTo(-3 + Math.PI * 2);
  });

  it('comes to a stand at rest', () => {
    const p = standAt({ x: 1, z: 2 }, -1.5, 0.4, 1);
    atRest(p);
    expect(p.yaw).toBeCloseTo(0.4);
  });
});

describe('a kick', () => {
  const [at, to, home] = [
    { x: 0, z: 0 },
    { x: 1, z: 0 },
    { x: -5, z: 5 },
  ];

  it('strikes with the hind legs, back turned, then takes the square, all in its time', () => {
    const strike = kickerAt(at, to, STRIKE_MS);
    expect(Math.cos(strike.yaw - headingOf(at, to))).toBeCloseTo(-1);
    expect(strike.hind).toBeLessThan(-1);
    expect(strike.x).toBe(0);
    const end = kickerAt(at, to, PACE.kick);
    atRest(end);
    expect(end.x).toBe(1);
  });

  it('sends the other home, standing again before the next thing happens', () => {
    expect(kickedAt(to, home, 0, 1, 0).x).toBe(1);
    expect(kickedAt(to, home, 0, 1, 400).y).toBeGreaterThan(2);
    const end = kickedAt(to, home, 0, 1, HOME_MS - STRIKE_MS + 480);
    atRest(end);
    expect([end.x, end.z]).toEqual([-5, 5]);
    expect(HOME_MS).toBeLessThan(PACE.kick);
  });
});

it('every gesture starts and ends at rest', () => {
  const still = () => standing({ x: 2, z: 3 }, 1);
  for (const gesture of [prance, rearAt, sulk, tremble]) {
    atRest(gesture(still(), 0));
    atRest(gesture(still(), 1));
  }
  atRest(dropAt(still(), 1));
  atRest(leapAt({ x: 0, z: 0 }, { x: 3, z: 1 }, 0, 1, 2));
});
