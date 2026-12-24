import { describe, expect, it } from 'vitest';
import { money, number, span, times } from './format.js';

describe('format', () => {
  it('writes money, counts and time the Vietnamese way', () => {
    expect([0, 3.2, 12, 950.9, 1250, 45_000, 3_450_000, 2e9, 7e15].map(money)).toEqual([
      '0đ',
      '3,2k',
      '12k',
      '950k',
      '1,2tr',
      '45tr',
      '3,4 tỷ',
      '2 ngàn tỷ',
      '7 tỷ²',
    ]);
    expect(number(1234567)).toBe('1.234.567');
    expect(times(2.4)).toBe('×2,4');
    expect(span(11520)).toBe('3 giờ 12 phút');
  });
});
