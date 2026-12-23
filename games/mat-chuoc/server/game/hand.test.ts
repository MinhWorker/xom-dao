import { describe, expect, it } from 'vitest';
import { shanten, waits } from './hand.js';
import type { Meld } from './model.js';
import { payments, scoreHand, type Win } from './scoring.js';
import { countKinds, kindOf, type Tile } from './tiles.js';

const BASE = { v: 0, s: 9, t: 18, z: 27 } as const;
/** '123v 55s 111z': v Vạn, s Sách, t Văn, z winds 1–4 and dragons 5–7. */
function tiles(text: string): Tile[] {
  const used = new Map<number, number>();
  return text
    .split(' ')
    .filter(Boolean)
    .flatMap((part) =>
      [...part.slice(0, -1)].map((d) => {
        const kind = BASE[part.at(-1) as keyof typeof BASE] + Number(d) - 1;
        const n = used.get(kind) ?? 0;
        used.set(kind, n + 1);
        return kind * 4 + n;
      }),
    );
}
const away = (text: string, open = 0) => shanten(countKinds(tiles(text)), open);

describe('shanten', () => {
  it('counts how far a hand is', () => {
    expect(away('123v 456v 789v 123s 55t')).toBe(-1);
    expect(away('123v 456v 789v 12s 55t')).toBe(0);
    expect(away('123v 456v 11s 33s 55t 7t')).toBe(1);
    expect(away('11v 33v 55v 77s 99s 11t 5z')).toBe(0);
    expect(away('19v 19s 19t 1234567z')).toBe(0);
    expect(away('147v 258s 369t 1234z')).toBe(6);
    expect(away('123v 55t', 3)).toBe(-1);
  });

  it('knows what a hand waits for', () => {
    const w = (text: string, open = 0) => waits(countKinds(tiles(text)), open);
    expect(w('123v 456v 789v 23s 55t')).toEqual([9, 12]);
    expect(w('1112345678999v')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(w('19v 19s 19t 1234567z')).toHaveLength(13);
    expect(w('123v 456v 11s 33s 55t 7t')).toEqual([]);
    // Every copy of what it needs is already in the hand.
    expect(w('1111s', 3)).toEqual([]);
  });
});

describe('scoring', () => {
  const win = (text: string, more: Partial<Win> = {}) => {
    const hand = tiles(text);
    return scoreHand({
      hand,
      melds: [],
      flowers: [136 + 1],
      tile: hand.at(-1) as Tile,
      selfDraw: false,
      seatWind: 0,
      roundWind: 0,
      ...more,
    });
  };
  const names = (s: ReturnType<typeof win>) => s?.fans.map((f) => f.name);
  const pong = (text: string): Meld => ({
    type: 'pong',
    tiles: tiles(text),
    from: 1,
    taken: tiles(text)[0] as Tile,
    hidden: false,
  });

  it('refuses a hand that has not won', () => {
    expect(win('123v 456v 789v 12s 55t')).toBeNull();
    expect(win('123v 456v 789v 124s 55t')).toBeNull();
  });

  it('counts the everyday patterns', () => {
    expect(names(win('123v 456v 789s 123s 55t'))).toEqual(['Bình hồ', 'Kín bài']);
    expect(win('123v 456v 789s 123s 55t', { melds: [] })?.total).toBe(2);
    expect(names(win('123v 456v 55t 111z', { melds: [pong('666z')] }))).toEqual([
      'Phỗng Phát',
      'Gió vòng Đông',
      'Gió ghế Đông',
    ]);
    expect(names(win('123v 456v 789v 11v 555z', { selfDraw: true, flowers: [] }))).toEqual([
      'Hỗn nhất sắc',
      'Phỗng Trung',
      'Tự bốc',
      'Kín bài',
      'Không hoa',
    ]);
    expect(win('11v 33v 55v 77s 99s 11t 55z')?.fans[0]).toEqual({ name: 'Bảy đôi', fan: 4 });
  });

  it('reads the same tiles the dearer way', () => {
    // 111222333 is three phỗng rather than three runs when the hand is all phỗng.
    const s = win('111v 222v 333v 99s', { melds: [pong('888t')] });
    expect(names(s)).toContain('Đối đối hồ');
  });

  it('knows the limit hands', () => {
    const only = (s: ReturnType<typeof win>) => s?.fans.length === 1 && s.fans[0]?.name;
    expect(only(win('19v 19s 19t 12345677z'))).toBe('Thập tam yêu');
    expect(only(win('11123455678999v'))).toBe('Cửu liên bảo đăng');
    expect(only(win('111z 222z 333z 444z 55t'))).toBe('Đại tứ hỷ');
    expect(only(win('111z 222z 555z 666z 77z'))).toBe('Tự nhất sắc');
    expect(only(win('111v 444v 777s 999t 33s'))).toBe('Tứ ám khắc');
    expect(only(win('33s 111v 444v 777s 999t'))).toBe(false);
    expect(only(win('123v 456v 789s 123s 55t', { first: 'heaven' }))).toBe('Thiên ù');
    expect(win('555z 666z 77z 123v 123s')?.fans[0]?.name).toBe('Tiểu tam nguyên');
  });

  it('pays the winner in full', () => {
    expect(payments(3, 1, 3, 4)).toEqual([-8, 32, -8, -16]);
    expect(payments(0, 0, null, 4)).toEqual([6, -2, -2, -2]);
    expect(kindOf(135)).toBe(33);
  });
});
