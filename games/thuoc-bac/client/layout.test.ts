import { describe, expect, it } from 'vitest';
import { type Box, layout } from './layout.js';

const WINDOWS = [
  [844, 390],
  [667, 375],
  [568, 320],
  [932, 430],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [390, 844],
  [360, 640],
  [320, 568],
  [768, 1024],
] as const;
const HUB = { width: 156, height: 52 };

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;
const within = (a: Box, b: Box) =>
  a.x >= b.x - 0.5 &&
  a.y >= b.y - 0.5 &&
  a.x + a.w <= b.x + b.w + 0.5 &&
  a.y + a.h <= b.y + b.h + 0.5;

describe.each(WINDOWS)('a window of %i × %i', (w, h) => {
  const at = layout(w, h, HUB);
  const corner = { x: w - HUB.width, y: 0, w: HUB.width, h: HUB.height };
  const { book, talk, bases, slots, fires, cook, pot, fan } = at;

  it('keeps everything on the stage, clear of each other and of the corner', () => {
    const all = { book, talk, bases, slots, fires, cook };
    for (const [name, box] of Object.entries({ ...all, pot, fan }))
      expect(within(box, at.stage), name).toBe(true);
    const boxes = Object.entries(all);
    for (const [i, [a, one]] of boxes.entries()) {
      expect(apart(one, corner), `${a} and the corner`).toBe(true);
      for (const [b, other] of boxes.slice(i + 1))
        expect(apart(one, other), `${a} ${b}`).toBe(true);
    }
    for (const side of [bases, fires, cook, slots]) expect(apart(pot, side)).toBe(true);
    for (const side of [bases, fires, cook]) expect(apart(fan, side)).toBe(true);
  });

  it('keeps the tabs in the cabinet, clear of the corner', () => {
    expect(within(at.tabs, at.cabinet)).toBe(true);
    expect(apart(at.tabs, corner)).toBe(true);
    expect(at.tabs.w).toBeGreaterThan(110);
    expect(within(at.note, at.cabinet)).toBe(true);
    expect(apart(at.note, corner)).toBe(true);
    expect(apart(at.note, at.tabs)).toBe(true);
    expect(at.tile).toBeGreaterThanOrEqual(55);
  });
});
