import { describe, expect, it } from 'vitest';
import type { Placement } from '../server/game/model.js';
import { badShips, turn, turnAt } from './setup.js';

const apart: Placement[] = [
  { x: 0, y: 0, v: false },
  { x: 0, y: 2, v: false },
  { x: 0, y: 4, v: false },
  { x: 0, y: 6, v: false },
  { x: 0, y: 8, v: false },
];

describe('badShips', () => {
  it('passes a fleet with water between every ship', () => {
    expect(badShips(apart)).toEqual([false, false, false, false, false]);
  });

  it('marks both ships that touch, even by a corner', () => {
    const ships = apart.map((s, i) => (i === 4 ? { x: 3, y: 7, v: false } : s));
    expect(badShips(ships)).toEqual([false, false, false, true, true]);
  });
});

describe('turn', () => {
  it('turns a ship in place when it fits', () => {
    const ships = apart.map((s, i) => (i === 4 ? { x: 8, y: 0, v: false } : s));
    expect(turn(ships, 4, 0)).toEqual({ x: 8, y: 0, v: true });
  });

  it('turns where it lies, touching, when no place along the line fits', () => {
    expect(turn(apart, 0, 0)).toEqual({ x: 0, y: 0, v: true });
  });

  it('keeps a turned ship on the sea', () => {
    expect(turnAt(0, { x: 5, y: 9, v: false }, 2)).toEqual({ x: 7, y: 5, v: true });
  });
});
