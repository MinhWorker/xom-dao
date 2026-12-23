import { describe, expect, it } from 'vitest';
import { legalMoves, type Move, STABLE, type View } from '../server/game/model.js';
import { changeOf, foreseen, horsesAfter } from './present.js';

const START: View = {
  players: ['a', 'b'],
  colors: [0, 2],
  horses: [
    [4, STABLE, STABLE, STABLE],
    [STABLE, STABLE, STABLE, STABLE],
  ],
  turn: 0,
  phase: 'roll',
  dice: null,
  last: null,
  step: 0,
  rankings: [],
  winner: null,
  clock: 30_000,
};
const later = (step: number, more: Partial<View> = {}): View => ({
  ...START,
  step,
  last: { kind: 'roll', seat: 0, value: 3, stuck: false },
  ...more,
});

describe('what a push changes', () => {
  it('opens a Match nothing has been shown of, and joins one under way', () => {
    expect(changeOf(null, START)).toBe('open');
    expect(changeOf(null, later(7))).toBe('jump');
    expect(changeOf(later(40), { ...START, players: ['b', 'a'] })).toBe('open');
  });

  it('plays one step, and jumps over more', () => {
    expect(changeOf(START, later(1))).toBe('play');
    expect(changeOf(later(1), later(1))).toBe('same');
    expect(changeOf(later(1), later(3))).toBe('jump');
  });
});

it('knows the move it already showed at the tap', () => {
  const [move] = legalMoves(START, 0, 3) as [Move];
  expect(foreseen({ kind: 'move', seat: 0, ...move }, 0, move)).toBe(true);
  expect(foreseen({ kind: 'move', seat: 0, ...move, to: 9 }, 0, move)).toBe(false);
  expect(foreseen(later(1).last, 0, move)).toBe(false);
  expect(horsesAfter(START, 0, move)[0]).toEqual([7, STABLE, STABLE, STABLE]);
});
