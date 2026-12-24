import { describe, expect, it } from 'vitest';
import { UPGRADES } from '../server/game/content.js';
import { skySize } from '../server/game/tuning.js';
import { money } from './dom.js';
import { type Box, beside, fitSky, isTall, shared, toScreen, toSky } from './layout.js';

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

/** A bench as `style.css` lays it out in a window: its room for cards, its labels, the tabs with "Đêm nay". */
function benchIn(w: number, h: number, drones: boolean) {
  const tall = isTall(w, h);
  const side = Math.min(330, Math.max(206, w * 0.25));
  const go = { w: tall ? w - 24 : side, h: h <= (tall ? 600 : 400) ? 133 : 144 };
  const top = tall ? 84 : 54;
  const bench = {
    x: 12,
    y: top,
    w: tall ? w - 24 : w - 36 - side,
    h: h - top - 10 - (tall ? go.h : 0),
  };
  const d = tall
    ? Math.min(54, bench.h * 0.074, bench.w * 0.14)
    : Math.max(38, Math.min(78, bench.h * 0.13, bench.w * 0.094));
  const size = { w: Math.max(d, 48), h: d + 15 };
  const own = Object.values(UPGRADES).filter(({ drone }) => !!drone === drones);
  const labels = own.map(({ at: [c, r] }) => ({
    x: bench.x + ((tall ? (r + 0.5) / 5 : (c + 0.5) / 8) * bench.w - size.w / 2),
    y: bench.y + ((tall ? (c + 0.5) / 8 : (r + 0.5) / 5) * bench.h - size.h / 2),
    ...size,
  }));
  return {
    room: { ...bench, w: w - 24, h: h - top - 10 },
    labels,
    tabs: { x: w - 12 - go.w, y: h - 10 - go.h, w: go.w, h: 50 },
    go: { x: w - 12 - go.w, y: h - 10 - go.h + 50, w: go.w, h: go.h - 50 },
  };
}

describe('beside', () => {
  const inside = (box: Box, room: Box) => Math.abs(shared(box, room) - box.w * box.h) < 0.01;

  it('keeps the card of every label whole, off the label and off "Đêm nay"', () => {
    for (const [w, h] of [...WINDOWS, [568, 320], [320, 568], [740, 360]] as const) {
      for (const drones of [false, true]) {
        const { room, labels, tabs, go } = benchIn(w, h, drones);
        for (const card of [
          { w: 176, h: 110 },
          { w: 232, h: 168 },
        ]) {
          for (const label of labels) {
            const others = labels.filter((other) => other !== label);
            const spot = beside(label, card, room, others, [tabs, go]);
            const box = { ...card, x: spot.x, y: spot.y };
            const where = `${w}x${h} ${Math.round(label.x)},${Math.round(label.y)} ${spot.side}`;
            expect(inside(box, room), where).toBe(true);
            expect(shared(box, label), where).toBe(0);
            if (h >= 360) expect(shared(box, go), where).toBe(0);
            if (Math.min(w, h) >= 360) expect(shared(box, tabs), where).toBe(0);
          }
        }
      }
    }
  });

  it('points the tail at the label, also where the window pushes the card along', () => {
    const room = { x: 0, y: 0, w: 400, h: 300 };
    const label = { x: 10, y: 4, w: 40, h: 40 };
    const spot = beside(label, { w: 200, h: 120 }, room, []);
    expect(spot).toEqual({ x: 64, y: 0, side: 'right', tail: 24 });
  });

  it('takes the side that hides the fewest labels', () => {
    const room = { x: 0, y: 0, w: 600, h: 300 };
    const label = { x: 280, y: 130, w: 40, h: 40 };
    const right = { x: 340, y: 130, w: 40, h: 40 };
    expect(beside(label, { w: 200, h: 80 }, room, [right]).side).toBe('left');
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
