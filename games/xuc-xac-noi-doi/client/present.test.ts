import { describe, expect, it } from 'vitest';
import { countOrder, distinct, lostDie, opening, settle } from './present.js';

describe('the count', () => {
  it('goes round the table from the one who claimed, ones among them when wild', () => {
    const dice = [[1, 4], [2, 4, 4], []];
    expect(countOrder(dice, 4, true, 1)).toEqual([
      { seat: 1, index: 1 },
      { seat: 1, index: 2 },
      { seat: 0, index: 0 },
      { seat: 0, index: 1 },
    ]);
    expect(countOrder(dice, 4, false, 0)).toHaveLength(3);
  });

  it('takes a die that was not counted if there is one', () => {
    expect(lostDie([1, 3, 4, 4], 4, true)).toBe(1);
    expect(lostDie([1, 4], 4, true)).toBe(1);
  });
});

describe('the pick', () => {
  const table = { wild: true, counts: [2, 2], bids: [{ seat: 1, count: 3, face: 4 }] };
  it('starts on the face held most', () => {
    expect(opening([1, 3, 3, 6], true)).toEqual({ face: 3, count: 3 });
    expect(opening([1, 1, 3], false)).toEqual({ face: 1, count: 2 });
    expect(opening([], true)).toEqual({ face: 6, count: 1 });
  });

  it('is raised to what may be claimed, and no higher than the table', () => {
    expect(settle(table, { face: 4, count: 1 })).toEqual({ face: 4, count: 4 });
    expect(settle(table, { face: 5, count: 1 })).toEqual({ face: 5, count: 3 });
    expect(settle(table, { face: 5, count: 9 })).toEqual({ face: 5, count: 4 });
  });

  it('moves to a face still open, or is none', () => {
    const near = { ...table, bids: [{ seat: 1, count: 4, face: 4 }] };
    expect(settle(near, { face: 2, count: 1 })).toEqual({ face: 6, count: 4 });
    expect(
      settle({ ...table, bids: [{ seat: 1, count: 4, face: 6 }] }, { face: 2, count: 1 }),
    ).toBe(null);
  });
});

it('numbers the computers apart', () => {
  expect(distinct(['Minh', 'Máy', 'Máy'])).toEqual(['Minh', 'Máy 1', 'Máy 2']);
});
