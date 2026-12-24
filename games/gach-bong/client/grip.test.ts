import { describe, expect, it } from 'vitest';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { boxOf, cellsOf } from '../server/game/shapes.js';
import { gripOf, middleOf, turned } from './grip.js';

const SHAPES = [
  ...new Map(
    ALL.flatMap((_, i) => levelAt(i).pieces.map(({ shape }) => [JSON.stringify(shape), shape])),
  ).values(),
];

describe('the hold on a piece', () => {
  it('stays under the finger while the piece grows and turns', () => {
    const finger = { x: 210, y: 340 };
    for (const shape of SHAPES)
      for (let turn = 0; turn < 4; turn++) {
        const [w, h] = boxOf(shape, turn);
        for (const [u, v] of cellsOf(shape, turn)) {
          const at = { x: u + 0.7 - w / 2, y: v + 0.4 - h / 2 };
          const grip = gripOf(shape, at, turn);
          const picked = middleOf(finger, grip, 20, turn);
          expect(picked.x + at.x * 20).toBeCloseTo(finger.x);
          expect(picked.y + at.y * 20).toBeCloseTo(finger.y);
          for (const [cell, on] of [
            [33, turn + 0.4],
            [50, turn + 1],
          ] as const) {
            const middle = middleOf(finger, grip, cell, on);
            const held = turned(grip, on);
            expect(middle.x + held.x * cell).toBeCloseTo(finger.x);
            expect(middle.y + held.y * cell).toBeCloseTo(finger.y);
          }
        }
      }
  });

  it('is on a tile wherever the touch was', () => {
    for (const shape of SHAPES) {
      const [w, h] = boxOf(shape, 0);
      for (let turn = 0; turn < 4; turn++)
        for (let x = -4; x <= 4; x += 0.5)
          for (let y = -4; y <= 4; y += 0.5) {
            const grip = gripOf(shape, { x, y }, turn);
            const on = cellsOf(shape, 0).some(
              ([u, v]) =>
                Math.abs(grip.x - (u + 0.5 - w / 2)) <= 0.5 + 1e-9 &&
                Math.abs(grip.y - (v + 0.5 - h / 2)) <= 0.5 + 1e-9,
            );
            expect(on).toBe(true);
          }
    }
  });
});
