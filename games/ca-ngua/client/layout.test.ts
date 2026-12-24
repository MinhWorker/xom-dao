import { HUB_CORNER } from '@xomdao/bridge';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  DRUM_TOP,
  EDGE,
  FRAME,
  lensFor,
  PLATE,
  screenOf,
  spotOf,
  TOP,
  yardCentre,
} from './layout.js';
import { DRUM_R } from './throw.js';

/** Phones lying down and upright, tablets and monitors. */
const WINDOWS = [
  [844, 390],
  [667, 375],
  [390, 760],
  [360, 640],
  [320, 568],
  [1024, 768],
  [768, 1024],
  [1280, 720],
  [2560, 1080],
] as const;

describe('the view', () => {
  it('keeps the board and the drum in the window and off the plaques', () => {
    for (const [w, h] of WINDOWS) {
      const lens = lensFor(w, h);
      const at = (x: number, y: number, z: number) => screenOf(new Vector3(x, y, z), lens, w, h);
      const corners = [-FRAME, FRAME].flatMap((x) => [-FRAME, FRAME].map((z) => at(x, TOP, z)));
      const drum = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ].map(([x, z]) =>
        at(lens.drum.x + (x as number) * DRUM_R, DRUM_TOP, lens.drum.z + (z as number) * DRUM_R),
      );
      for (const p of [...corners, ...drum]) {
        expect(p.x, `${w}x${h}`).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(w);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(h);
      }
      const left = Math.min(...corners.map((p) => p.x));
      const [top, bottom] = [
        Math.min(...corners.map((p) => p.y)),
        Math.max(...corners.map((p) => p.y)),
      ];
      if (lens.tall) {
        expect(top).toBeGreaterThanOrEqual(PLATE.h + EDGE);
        expect(bottom).toBeLessThanOrEqual(h - PLATE.h - EDGE);
      } else {
        expect(left).toBeGreaterThanOrEqual(PLATE.w + EDGE - 1);
        expect(Math.min(...drum.map((p) => p.y))).toBeGreaterThanOrEqual(HUB_CORNER.height);
      }
      // The board is as big as it can be: it takes most of the window's shorter side.
      expect((bottom - top) / Math.min(w, h)).toBeGreaterThan(0.6);
    }
  });

  it("puts the viewer's yard at the near left", () => {
    for (let viewer = 0; viewer < 4; viewer++) {
      const p = spotOf(yardCentre(viewer), viewer);
      expect(p.x).toBeLessThan(-3);
      expect(p.z).toBeGreaterThan(3);
    }
  });
});
