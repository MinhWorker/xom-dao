import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import {
  type Box,
  discardSpot,
  layoutTable,
  type NearSpot,
  rackSpots,
  seatLine,
  TILE_H,
} from './layout.js';

const WINDOWS: [number, number][] = [
  [640, 360],
  [667, 375],
  [844, 390],
  [932, 430],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
  [360, 640],
  [390, 844],
  [768, 1024],
];
const boxOf = (s: NearSpot): Box => ({
  x: s.px - s.w / 2,
  y: s.py - (s.w * TILE_H) / 2,
  w: s.w,
  h: s.w * TILE_H,
});
const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.5 ||
  b.x + b.w <= a.x + 0.5 ||
  a.y + a.h <= b.y + 0.5 ||
  b.y + b.h <= a.y + 0.5;

describe.each(WINDOWS)('a window of %i × %i', (width, height) => {
  const layout = layoutTable(width, height);

  it('holds the whole hand with any number of melds, nothing over anything', () => {
    for (let melds = 0; melds <= 4; melds++)
      for (const drawn of [false, true]) {
        const count = 13 - 3 * melds + (drawn ? 1 : 0);
        const spots = rackSpots(layout, count, drawn, Array(melds).fill(3));
        const boxes = [...spots.concealed, ...spots.melds.flat()].map(boxOf);
        for (const b of boxes) {
          expect(b.x).toBeGreaterThanOrEqual(0);
          expect(b.x + b.w).toBeLessThanOrEqual(width + 0.5);
          expect(b.y + b.h).toBeLessThanOrEqual(height);
        }
        for (const [i, a] of boxes.entries())
          for (const b of boxes.slice(i + 1)) expect(apart(a, b)).toBe(true);
      }
  });

  it('keeps the plates off each other, the hand and the corner of the Hub', () => {
    const hand = rackSpots(layout, 14, true, []).concealed.map(boxOf);
    const hub: Box = {
      x: width - HUB_CORNER.width,
      y: 0,
      w: HUB_CORNER.width,
      h: HUB_CORNER.height,
    };
    for (const [i, a] of layout.plates.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(width);
      expect(a.w).toBeGreaterThanOrEqual(66);
      for (const b of [...layout.plates.slice(i + 1), ...hand, hub]) expect(apart(a, b)).toBe(true);
    }
  });

  it('shows every discard above the hand, big enough to read', () => {
    for (let side = 0; side < 4; side++)
      for (let i = 0; i < 16; i++) {
        const s = discardSpot(layout.plan, side, i);
        const p = layout.eye.project(s.x, 0, s.z + TILE_H / 2);
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(width);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(layout.rack.top);
        expect(layout.eye.focal / p.depth).toBeGreaterThan(21);
      }
  });

  it('undoes its own projection', () => {
    const p = layout.eye.project(3, 1, -2);
    const q = layout.eye.unproject(p.x, p.y, p.depth);
    expect([q.x, q.y, q.z].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([3, 1, -2]);
  });
});

describe('the table', () => {
  it('lays no two discards on one spot, even of a long hand', () => {
    for (const [w, h] of WINDOWS) {
      const { plan } = layoutTable(w, h, [27, 27, 27, 27]);
      const spots = [0, 1, 2, 3].flatMap((side) =>
        Array.from({ length: 27 }, (_, i) => discardSpot(plan, side, i)),
      );
      for (const [i, a] of spots.entries())
        for (const b of spots.slice(i + 1))
          expect(Math.abs(a.x - b.x) > 0.99 || Math.abs(a.z - b.z) > 1.35).toBe(true);
    }
  });

  it("keeps the others' lines clear of the discards", () => {
    for (const [w, h] of WINDOWS) {
      const { plan } = layoutTable(w, h);
      for (const side of [1, 2, 3]) {
        const line = seatLine(plan, side, 14, true, true, []).concealed;
        for (let other = 0; other < 4; other++)
          for (let i = 0; i < 16; i++) {
            const d = discardSpot(plan, other, i);
            for (const s of line) {
              const x = side === 2 ? 0.5 : TILE_H / 2;
              const z = side === 2 ? TILE_H / 2 : 0.5;
              const clear =
                Math.abs(s.x - d.x) > x * s.scale + 0.49 ||
                Math.abs(s.z - d.z) > z * s.scale + TILE_H / 2 - 0.02;
              expect(clear).toBe(true);
            }
          }
      }
    }
  });
});
