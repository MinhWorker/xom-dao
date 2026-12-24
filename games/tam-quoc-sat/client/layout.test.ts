import { describe, expect, it } from 'vitest';
import { type Box, layoutOf, spread } from './layout.js';

const WINDOWS = [
  [844, 390],
  [667, 375],
  [740, 360],
  [932, 430],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
  [390, 844],
  [360, 640],
  [768, 1024],
] as const;
const corner = { width: 156, height: 52 };
const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1;

describe('layoutOf', () => {
  for (const [w, h] of WINDOWS)
    it(`keeps everything apart at ${w}×${h}`, () => {
      const l = layoutOf(w, h, corner);
      const hub = { x: w - corner.width, y: 0, w: corner.width, h: corner.height };
      const boxes: [string, Box][] = [
        ...l.panels.map((b, i): [string, Box] => [`panel ${i}`, b]),
        ...l.gear.map(({ box }, i): [string, Box] => [`gear ${i}`, box]),
        ['hand', l.hand],
        ['actions', l.actions],
        ['prompt', l.prompt],
        ['info', l.info],
        ['hub', hub],
      ];
      for (const [name, b] of boxes) {
        expect(b.x, name).toBeGreaterThanOrEqual(0);
        expect(b.y, name).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w, name).toBeLessThanOrEqual(w);
        expect(b.y + b.h, name).toBeLessThanOrEqual(h);
      }
      for (const [i, [a, one]] of boxes.entries())
        for (const [b, two] of boxes.slice(i + 1)) expect(apart(one, two), `${a}, ${b}`).toBe(true);
      expect(l.middle.h).toBeGreaterThan(50);
    });
});

it('keeps any number of cards inside the hand', () => {
  const { hand, card } = layoutOf(844, 390, corner);
  for (const n of [1, 4, 9, 20]) {
    const { x, step } = spread(n, hand, card.w);
    expect(x).toBeGreaterThanOrEqual(hand.x);
    expect(x + step * (n - 1) + card.w).toBeLessThanOrEqual(hand.x + hand.w + 0.01);
  }
});
