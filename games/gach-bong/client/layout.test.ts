import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { type Box, layoutOf } from './layout.js';

const CORNER = { w: HUB_CORNER.width, h: HUB_CORNER.height };

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;

describe.each([
  [844, 390],
  [667, 375],
  [390, 844],
  [360, 640],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
])('on %i×%i', (w, h) => {
  it('keeps the floor, its numbers and the crate on the screen and apart, on every level', () => {
    for (let i = 0; i < ALL.length; i++) {
      const level = levelAt(i);
      const l = layoutOf(w, h, level);
      const numbers = l.strip * level.colours;
      const all = {
        x: l.floor.x - numbers,
        y: l.floor.y - numbers,
        w: l.floor.w + numbers,
        h: l.floor.h + numbers,
      };
      for (const box of [all, l.crate, l.side, ...l.slots]) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(w);
        expect(box.y + box.h).toBeLessThanOrEqual(h);
      }
      expect(apart(all, l.crate)).toBe(true);
      expect(apart(all, l.side)).toBe(true);
      expect(apart(l.crate, { x: w - CORNER.w, y: 0, w: CORNER.w, h: CORNER.h })).toBe(true);
      expect(apart(all, { x: w - CORNER.w, y: 0, w: CORNER.w, h: CORNER.h })).toBe(true);
      expect(l.cell).toBeGreaterThan(30);
      for (const slot of l.slots) expect(Math.min(slot.w, slot.h)).toBeGreaterThan(48);
    }
  });
});
