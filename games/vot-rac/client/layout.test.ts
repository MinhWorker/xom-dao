import { describe, expect, it } from 'vitest';
import { money, span, weight } from './format.js';
import { edgePoint, scaleFor } from './layout.js';

describe('the camera', () => {
  it('shows about as much sea on every window', () => {
    for (const [w, h] of [
      [1920, 1080],
      [844, 390],
      [390, 844],
      [1024, 768],
    ] as const) {
      const scale = scaleFor(w, h, 20);
      expect(Math.min(w, h) / scale).toBeGreaterThan(13);
      expect(Math.max(w, h) / scale).toBeLessThan(48);
    }
  });
});

describe('arrows', () => {
  const corner = { width: 156, height: 52 };
  it('stand at the edge, clear of the Hub', () => {
    for (let a = 0; a < 6.28; a += 0.05) {
      const spot = edgePoint(
        { w: 844, h: 390 },
        422 + Math.cos(a) * 2e3,
        195 + Math.sin(a) * 2e3,
        corner,
      );
      if (!spot) throw new Error('no arrow');
      expect(spot.x).toBeGreaterThan(20);
      expect(spot.x).toBeLessThan(824);
      expect(spot.y).toBeGreaterThan(20);
      expect(spot.y).toBeLessThan(370);
      expect(spot.x > 844 - 156 - 20 && spot.y < 52 + 20).toBe(false);
    }
  });
  it('are not needed for what is in sight', () => {
    expect(edgePoint({ w: 844, h: 390 }, 400, 200, corner)).toBeNull();
  });
});

it('writes numbers the Vietnamese way', () => {
  expect([0, 25, 999, 1240, 12_000, 3_400_000, 2.5e9].map(money)).toEqual([
    '0đ',
    '25k',
    '999k',
    '1,2tr',
    '12tr',
    '3,4 tỷ',
    '2,5 nghìn tỷ',
  ]);
  expect([12, 1234, 45_600].map(weight)).toEqual(['12 kg', '1,2 tấn', '45,6 tấn']);
  expect([90, 5400, 200_000].map(span)).toEqual(['2 phút', '1 giờ 30 phút', '2 ngày']);
});
