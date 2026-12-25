import { describe, expect, it } from 'vitest';
import { deedText, standings, tapBack, tapPile, tooMany } from './present.js';

const bank = [5, 5, 5, 3, 0, 5];
const none = [0, 0, 0, 0, 0, 0];

describe('tapPile', () => {
  it('picks one, then two of a big pile, then none', () => {
    const one = tapPile(bank, none, 0);
    expect(one).toEqual([1, 0, 0, 0, 0, 0]);
    expect(tapPile(bank, one, 0)).toEqual([2, 0, 0, 0, 0, 0]);
    expect(tapPile(bank, [2, 0, 0, 0, 0, 0], 0)).toEqual(none);
    expect(tapPile(bank, [0, 0, 0, 1, 0, 0], 3)).toEqual(none);
  });

  it('picks up to three kinds, and never gold or from an empty pile', () => {
    expect(tapPile(bank, [2, 0, 0, 0, 0, 0], 1)).toEqual([1, 1, 0, 0, 0, 0]);
    expect(tapPile([5, 5, 5, 5, 5, 5], [1, 1, 1, 0, 0, 0], 3)).toEqual([1, 1, 1, 0, 0, 0]);
    expect(tapPile(bank, [1, 1, 0, 0, 0, 0], 1)).toEqual([1, 0, 0, 0, 0, 0]);
    expect(tapPile(bank, none, 4)).toEqual(none);
    expect(tapPile(bank, none, 5)).toEqual(none);
  });
});

it('gives back only what is over ten', () => {
  const gems = [6, 5, 1, 0, 0, 0];
  expect(tooMany(gems)).toBe(2);
  const one = tapBack(gems, none, 0);
  const two = tapBack(gems, one, 0);
  expect(two).toEqual([2, 0, 0, 0, 0, 0]);
  expect(tapBack(gems, two, 1)).toEqual(two);
  expect(tapBack(gems, two, 0)).toEqual(none);
  expect(tapBack(gems, none, 3)).toEqual(none);
});

it('says what was done', () => {
  expect(deedText({ seat: 0, did: 'take', gems: [1, 1, 1, 0, 0, 0], back: none })).toBe(
    'Lấy 3 ngọc',
  );
  expect(deedText({ seat: 0, did: 'hold', card: 70, gold: true, back: none })).toBe(
    'Giữ vương miện',
  );
});

it('orders the shops by place', () => {
  const shop = { gems: none, cards: [], held: [], guests: [] };
  const shops = [3, 12, 7].map((points) => ({ ...shop, points }));
  expect(standings(shops).map((s) => [s.seat, s.place])).toEqual([
    [1, 1],
    [2, 2],
    [0, 3],
  ]);
});
