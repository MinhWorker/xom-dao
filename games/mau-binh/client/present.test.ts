import { describe, expect, it } from 'vitest';
import type { Rows } from '../server/game/cards.js';
import type { RoundResult } from '../server/game/model.js';
import { entryOf, scoreRound } from '../server/game/scoring.js';
import { chiTags, extra, makers, scooped, signed, strongest, versus } from './present.js';

const SUIT = { s: 0, c: 1, d: 2, h: 3 } as const;
const RANK = '23456789TJQKA';
/** "Ks Kh" as cards. */
const cards = (text: string) =>
  text.split(' ').map((c) => RANK.indexOf(c[0] as string) * 4 + SUIT[c[1] as keyof typeof SUIT]);

function round(...hands: string[][]): RoundResult {
  const rows = hands.map((h) => h.map(cards) as Rows);
  const entries = rows.map((r) => entryOf(r, false));
  return {
    rows,
    fouls: entries.map((e) => e.foul),
    auto: rows.map(() => false),
    specials: entries.map((e) => e.special),
    ...scoreRound(entries),
  };
}

const strong = ['Ah Kh 9h 5h 2h', 'Qs Qd 8c 4s 3s', 'Jc Jd 7s'];
const weak = ['Ts Th 6d 5c 4c', '9s 9d Kc 7h 2c', 'Ac 8s 3d'];
const foul = ['Ad 7c 5s 4h 2d', 'Ks Kd 6h 5d 3c', 'Qh Tc 6s'];

describe('the result on screen', () => {
  it('says how the player did in each chi, and in all', () => {
    const r = round(strong, weak);
    expect(chiTags(r, 0, 0)).toEqual([
      { seat: 0, name: 'Thùng', points: 1 },
      { seat: 1, name: 'Đôi', points: 1 },
    ]);
    expect(chiTags(r, 0, 1).map((t) => t.points)).toEqual([-1, -1]);
    expect(chiTags(r, 0, -1).every((t) => t.points === null)).toBe(true);
    expect(versus(r, 1, 0, 0, false)).toBeNull();
    expect(versus(r, 1, 0, 2, false)).toBe(2);
    expect(versus(r, 1, 0, 3, true)).toBe(r.points[0]);
    expect(scooped(r, 0)).toEqual([1]);
    expect(scooped(r, 1)).toEqual([1]);
    expect(scooped(r, -1)).toEqual([1]);
  });

  it('weighs no chi of a binh lủng, and never calls it the strongest', () => {
    const r = round(strong, foul);
    expect(r.fouls).toEqual([false, true]);
    expect(chiTags(r, 1, 0).map((t) => t.points)).toEqual([null, null]);
    expect(strongest(r, 1)).toEqual([0]);
    expect(versus(r, 1, 0, 3, false)).toBeNull();
    expect(versus(r, 1, 0, 3, true)).toBe(6);
    expect(scooped(r, 0)).toEqual([]);
  });

  it('picks out the cards that make a hand', () => {
    expect(makers(cards('Ks Kh 9d 4c 2s'))).toEqual(cards('Ks Kh'));
    expect(makers(cards('Ks Kh 9d 9c 2s'))).toHaveLength(4);
    expect(makers(cards('Ks Qh Jd Tc 9s'))).toHaveLength(5);
    expect(makers(cards('Ks Qs 7s 4s 2s'))).toHaveLength(5);
    expect(makers(cards('Ks Qh 7s 4s 2s'))).toEqual([]);
    expect(extra(2, cards('7s 7h 7d'))).toBe(3);
    expect(extra(0, cards('Ks Kh 9d 4c 2s'))).toBe(0);
  });

  it('writes points with a sign', () => {
    expect([3, 0, -2].map(signed)).toEqual(['+3', '0', '−2']);
  });
});
