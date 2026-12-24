import { describe, expect, it } from 'vitest';
import { skySize } from '../server/game/tuning.js';
import { money } from './dom.js';
import { fitSky, isTall, toScreen, toSky } from './layout.js';

const WINDOWS = [
  [844, 390],
  [667, 375],
  [390, 844],
  [360, 640],
  [768, 1024],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
] as const;

describe('fitSky', () => {
  it('keeps the whole sky over the shore in every window and place', () => {
    for (const [w, h] of WINDOWS) {
      for (let place = 0; place < 7; place++) {
        const sky = skySize(place, isTall(w, h));
        const l = fitSky(w, h, sky);
        const low = toScreen(l, sky.w, sky.h);
        expect(l.x).toBeGreaterThanOrEqual(0);
        expect(l.y).toBeGreaterThanOrEqual(0);
        expect(low.x).toBeLessThanOrEqual(w);
        expect(low.y).toBeLessThanOrEqual(l.shore + 0.01);
        expect((sky.w * sky.h * l.scale ** 2) / (w * h)).toBeGreaterThan(0.4);
        const back = toSky(l, ...(Object.values(toScreen(l, 200, 100)) as [number, number]));
        expect(back).toEqual({ x: 200, y: 100 });
      }
    }
  });
});

it('writes money short', () => {
  expect(
    [5, 999, 1000, 100_000, 999_900, 12_540, 125_400, 3_200_000, 1e9, 4.56e12].map(money),
  ).toEqual([
    '5k',
    '999k',
    '1tr',
    '100tr',
    '999tr',
    '12,5tr',
    '125tr',
    '3,2 tỷ',
    '1 nghìn tỷ',
    '4,56 triệu tỷ',
  ]);
});
