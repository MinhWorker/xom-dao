import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import { BOWL, type Box, inBowl, layoutTable, MOST_DICE, PITCH } from './layout.js';

const WINDOWS = [
  [640, 360],
  [667, 375],
  [844, 390],
  [932, 430],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
  [390, 844],
  [360, 740],
  [768, 1024],
] as const;

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;

describe('the table', () => {
  for (const [w, h] of WINDOWS)
    for (const seats of [2, 3, 4, 5, 6])
      it(`keeps everything apart and in the window: ${w}×${h}, ${seats} seats`, () => {
        const { spots, claim, panel } = layoutTable(w, h, HUB_CORNER, seats);
        expect(spots).toHaveLength(seats);
        const things: Record<string, Box> = {
          hub: { x: w - HUB_CORNER.width, y: 0, w: HUB_CORNER.width, h: HUB_CORNER.height },
          claim,
          panel,
          'own plate': (spots[0] as { plate: Box }).plate,
          ...Object.fromEntries(spots.map((s, i) => [`seat ${i}`, s.box])),
        };
        const names = Object.keys(things);
        for (const [i, a] of names.entries()) {
          const box = things[a] as Box;
          expect(box.x, a).toBeGreaterThanOrEqual(0);
          expect(box.y, a).toBeGreaterThanOrEqual(0);
          expect(box.x + box.w, a).toBeLessThanOrEqual(w + 0.5);
          expect(box.y + box.h, a).toBeLessThanOrEqual(h + 0.5);
          for (const b of names.slice(i + 1))
            expect(apart(box, things[b] as Box), `${a} and ${b}`).toBe(true);
        }
        for (const { box, die } of spots)
          expect(die * PITCH * MOST_DICE).toBeLessThanOrEqual(box.w + 0.5);
      });
});

it('fits the dice under the bowl', () => {
  for (let n = 1; n <= MOST_DICE; n++)
    for (let i = 0; i < n; i++) {
      const { x, z } = inBowl(i, n);
      expect(Math.hypot(x, z) + 0.7).toBeLessThan(BOWL);
    }
});
