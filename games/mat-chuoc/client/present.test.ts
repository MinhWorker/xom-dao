import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../manifest.js';
import { MatChuocGame } from '../server/game/MatChuocGame.js';
import type { HandResult, Meld, View } from '../server/game/model.js';
import { headline, hintOf, kongsOf, placeOf, shouts, waitsOf } from './present.js';

const IDS = ['a', 'b', 'c', 'd'];
const game = testGame(new MatChuocGame(), IDS, {
  options: optionsSchema(manifest).parse({}),
  bots: IDS,
});
const base = game.view('a') as View;
const four = (kind: number, n: number) => Array.from({ length: n }, (_, i) => kind * 4 + i);
const pong = (kind: number): Meld => ({
  type: 'pong',
  tiles: four(kind, 3),
  from: 1,
  taken: kind * 4,
  hidden: false,
});
/** Seat 0 to play with `rack`. */
const mine = (rack: number[], melds: Meld[] = []): View => ({
  ...base,
  phase: 'turn',
  turn: 0,
  drew: true,
  drawn: rack.at(-1) as number,
  rack,
  melds: [melds, [], [], []],
  discards: [[], [], [], []],
});

describe('present', () => {
  it('says what a hand waits for once a tile is thrown, and how many are left', () => {
    // 123 456 789 Vạn, 55 Sách, 23 Văn and a lone Đông.
    const rack = [0, 4, 8, 12, 16, 20, 24, 28, 32, 52, 53, 76, 80, 108];
    expect(waitsOf(mine(rack), 0, 108)).toEqual([
      { kind: 18, left: 4 },
      { kind: 21, left: 4 },
    ]);
    expect(waitsOf(mine(rack), 0)).toEqual([]);
    expect(hintOf(mine(rack), 0)).toBe(108);
    expect(hintOf({ ...mine(rack), turn: 1 }, 0)).toBeNull();
  });

  it('offers a cống from the hand or onto a phỗng', () => {
    expect(kongsOf(mine([...four(3, 4), 40]), 0)).toEqual([3]);
    expect(kongsOf(mine([15, 40], [pong(3)]), 0)).toEqual([3]);
    expect(kongsOf({ ...mine([15, 40], [pong(3)]), drew: false }, 0)).toEqual([]);
  });

  it('calls out new melds only', () => {
    const a = mine([40]);
    const b = { ...a, melds: [[pong(3)], [], [], []] };
    expect(shouts(a, b)).toEqual([{ seat: 0, text: 'Phỗng!' }]);
    expect(shouts(b, b)).toEqual([]);
    const kong: Meld = { ...pong(3), type: 'kong', tiles: four(3, 4) };
    expect(shouts(b, { ...b, melds: [[kong], [], [], []] })).toEqual([{ seat: 0, text: 'Cống!' }]);
  });

  it('heads a result', () => {
    const r = { winner: 2, from: 1, total: 3 } as HandResult;
    const nameOf = (s: number) => `P${s}`;
    expect(headline(r, nameOf)).toEqual({ title: 'P2 ù!', detail: 'quân P1 đánh · 3 phán' });
    expect(headline({ ...r, winner: -1 }, nameOf).title).toBe('Hòa ván');
    expect([0, 1, 2, 3].map((s) => placeOf([5, 5, -4, -6], s))).toEqual([1, 1, 3, 4]);
  });
});
