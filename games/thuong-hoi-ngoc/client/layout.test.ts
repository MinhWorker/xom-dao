import { describe, expect, it } from 'vitest';
import { type Box, layoutOf } from './layout.js';

const WINDOWS = [
  [640, 360],
  [667, 375],
  [844, 390],
  [932, 430],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
  [2560, 1152],
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
] as const;

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;

describe('layoutOf', () => {
  for (const [w, h] of WINDOWS)
    for (const others of [1, 2, 3, 4])
      it(`fits ${w}×${h} with ${others} others`, () => {
        const watching = others === 4;
        const l = layoutOf(w, h, others, undefined, watching);
        const all = [...l.panels, l.guests, l.bank, l.market, l.mine, l.held, l.act].filter(
          (b) => b.w > 0,
        );
        const corner = { x: w - 156, y: 0, w: 156, h: 52 };
        for (const [i, a] of all.entries()) {
          expect(Math.min(a.x, a.y, a.h)).toBeGreaterThanOrEqual(0);
          expect(a.x + a.w).toBeLessThanOrEqual(w + 0.5);
          expect(a.y + a.h).toBeLessThanOrEqual(h + 0.5);
          expect(apart(a, corner)).toBe(true);
          for (const b of all.slice(i + 1)) expect(apart(a, b)).toBe(true);
        }
        expect(l.market.card.w).toBeGreaterThan(62);
        expect(l.market.card.h).toBeGreaterThan(62);
        expect(l.act.w).toBeGreaterThan(125);
      });
});
