import { describe, expect, it } from 'vitest';
import { H, W } from '../server/game/model.js';
import { amount, decimal, percent, span } from './format.js';
import { onWindow, roomFor, viewFor } from './layout.js';

describe('the camera', () => {
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [844, 390],
    [640, 360],
    [390, 844],
    [360, 640],
    [1024, 768],
    [768, 1024],
    [2560, 1080],
  ] as const)
    it(`has the whole field in the room of ${w}×${h}, and fills one side of it`, () => {
      const room = roomFor(w, h);
      const view = viewFor(w, h, room);
      const spots = [0, W - 1.3].flatMap((x) =>
        [0, H / 2, H].map((z) => onWindow(view, [x, 0, z], w, h)),
      );
      const xs = spots.map(({ x }) => x);
      const ys = spots.map(({ y }) => y);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(room.left - 1);
      expect(Math.max(...xs)).toBeLessThanOrEqual(room.right + 1);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(room.top - 1);
      expect(Math.max(...ys)).toBeLessThanOrEqual(room.bottom + 1);
      const across = (Math.max(...xs) - Math.min(...xs)) / (room.right - room.left);
      const down = (Math.max(...ys) - Math.min(...ys)) / (room.bottom - room.top);
      expect(Math.max(across, down)).toBeGreaterThan(0.8);
      // The city is at the left, or at the foot of a tall window.
      const [city, dark] = [onWindow(view, [0, 0, 6], w, h), onWindow(view, [24, 0, 6], w, h)];
      if (view.tall) expect(city.y).toBeGreaterThan(dark.y);
      else expect(city.x).toBeLessThan(dark.x);
    });
});

describe('numbers', () => {
  it('are written the Vietnamese way', () => {
    expect([0, 950, 9400, 12_340, 1_234_000, 56_700_000, 3.4e9].map(amount)).toEqual([
      ...['0', '950', '9.400', '12,3k', '1,23tr', '56,7tr', '3,4 tỷ'],
    ]);
    expect([decimal(1.5), decimal(2), decimal(10), percent(0.25), percent(1.2)]).toEqual([
      ...['1,5', '2', '10', '25%', '120%'],
    ]);
    expect([span(60), span(3600 * 5), span(4000)]).toEqual(['1 phút', '5 giờ', '1 giờ 7 phút']);
  });
});
