import { describe, expect, it } from 'vitest';
import { readLevel } from './levels.js';
import { ALL } from './model.js';
import { advance, type Body, type World, wake } from './physics.js';
import { shapeOf } from './pieces.js';
import { levelAt } from './rules.js';

const H = 1 / 120;
const world = (bodies: readonly Body[]): World => ({
  bodies: bodies.map((b) => ({ ...b })),
  touch: [],
});
const run = (it: World, ground: Parameters<typeof advance>[1], steps: number) => {
  for (let i = 0; i < steps; i++) advance(it, ground, shapeOf, H);
};

describe('advance', () => {
  it('lets every castle stand by itself, and fall asleep', () => {
    ALL.forEach((_, i) => {
      const level = levelAt(i);
      const castle = world(level.bodies);
      castle.bodies.forEach(wake);
      run(castle, level.ground, 420);
      castle.bodies.forEach((b, k) => {
        const was = level.bodies[k] as Body;
        const moved = Math.max(Math.abs(b.x - was.x), Math.abs(b.y - was.y));
        expect(moved, `level ${i + 1}: ${b.kind} at ${was.x}`).toBeLessThan(0.1);
      });
      expect(
        castle.bodies.every((b) => b.asleep),
        `level ${i + 1} sleeps`,
      ).toBe(true);
    });
  });

  it('drops a stone on the ground and lets it lie there', () => {
    const { bodies, ground } = readLevel('c/./dk5');
    const it = world(bodies);
    const stone = it.bodies[0] as Body;
    stone.y += 3;
    wake(stone);
    run(it, ground, 400);
    expect(stone.y).toBeCloseTo(0.4, 1);
    expect(stone.asleep).toBe(true);
  });

  it('rolls a ball over the seams of flat land without a bump', () => {
    const { bodies, ground } = readLevel('c/-14,0 3,0 5,0 7,0 40,0/to1');
    const it = world(bodies);
    const ball = it.bodies[0] as Body;
    wake(ball);
    ball.vx = 6;
    for (let i = 0; i < 200; i++) {
      advance(it, ground, shapeOf, H);
      expect(ball.y).toBeLessThan(0.47);
    }
    expect(ball.x).toBeGreaterThan(6);
  });

  it('goes on the same after a trip through JSON', () => {
    const { bodies, ground } = readLevel('c/./tp13 tp15 tb14 sp13 sp15 sb14 M14');
    const a = world(bodies);
    a.bodies.forEach(wake);
    (a.bodies[0] as Body).vx = 7;
    run(a, ground, 40);
    const b = JSON.parse(JSON.stringify(a)) as World;
    run(a, ground, 120);
    run(b, ground, 120);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});
