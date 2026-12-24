import { describe, expect, it } from 'vitest';
import { DIRS, swipe } from '../server/game/herd.js';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { AIM, across, plotOf, roomOf, swipeOf } from './layout.js';
import { slideAt, slideTime } from './motion.js';

describe('the field on screen', () => {
  it('lies along the window', () => {
    expect(plotOf({ width: 6, height: 5 }, true)).toMatchObject({
      over: true,
      columns: 5,
      rows: 6,
    });
    expect(plotOf({ width: 6, height: 5 }, false)).toMatchObject({ over: false, columns: 6 });
    expect(plotOf({ width: 5, height: 5 }, true).over).toBe(false);
  });

  it('moves everyone the way the finger went, turned over or not', () => {
    for (const [i] of ALL.entries()) {
      const level = levelAt(i);
      for (const tall of [false, true]) {
        const { over, spots } = plotOf(level, tall);
        for (const dir of DIRS) {
          const herd = {
            beasts: level.beasts.map((b) => b.from),
            ducks: level.ducks,
            hay: level.hay,
          };
          for (const { from, to } of swipe(level, herd, across(dir, over)).beasts) {
            const [a, b] = [spots[from], spots[to]];
            const [dx, dz] = [(b?.x ?? 0) - (a?.x ?? 0), (b?.z ?? 0) - (a?.z ?? 0)];
            const far = Math.abs(dx) + Math.abs(dz);
            expect([dx, dz]).toEqual([AIM[dir].x * far + 0, AIM[dir].z * far + 0]);
          }
        }
      }
    }
  });

  it('has room beside the buttons on every window', () => {
    for (const [w, h] of [
      [844, 390],
      [667, 375],
      [390, 844],
      [320, 568],
      [1920, 1080],
    ] as const) {
      const { left, right, top, bottom } = roomOf(w, h);
      expect(right - left).toBeGreaterThan(w * 0.5);
      expect(bottom - top).toBeGreaterThan(h * 0.55);
    }
  });
});

describe('a finger', () => {
  it('has to go somewhere, and mostly one way', () => {
    expect(swipeOf(10, 4)).toBeNull();
    expect(swipeOf(40, 38)).toBeNull();
    expect(swipeOf(40, 5)).toBe('R');
    expect(swipeOf(-40, 5)).toBe('L');
    expect(swipeOf(3, -30)).toBe('U');
    expect(swipeOf(3, 30)).toBe('D');
  });
});

describe('a slide', () => {
  it('gets there when it says, never backwards', () => {
    for (const cells of [1, 2, 5, 7]) {
      let before = 0;
      for (let t = 0; t <= slideTime(cells); t += 0.01) {
        const now = slideAt(t, cells);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
      expect(slideAt(slideTime(cells), cells)).toBeCloseTo(cells, 6);
      expect(slideAt(slideTime(cells) - 0.02, cells)).toBeLessThan(cells);
    }
  });
});
