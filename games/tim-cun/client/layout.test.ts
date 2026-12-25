import { describe, expect, it } from 'vitest';
import { readLevel } from '../server/game/levels.js';
import { ALL } from '../server/game/model.js';
import { after, levelAt } from '../server/game/rules.js';
import { DIRS, move, yardOf } from '../server/game/yard.js';
import { AIM, across, plotOf, roomOf, swipeOf } from './layout.js';
import { rollAt, rollTime } from './motion.js';
import { tapOn, trailOf } from './present.js';

describe('the yard on screen', () => {
  it('lies along the window', () => {
    expect(plotOf({ width: 6, height: 5 }, true)).toMatchObject({
      over: true,
      columns: 5,
      rows: 6,
    });
    expect(plotOf({ width: 6, height: 5 }, false)).toMatchObject({ over: false, columns: 6 });
    expect(plotOf({ width: 5, height: 5 }, true).over).toBe(false);
  });

  it('moves the kid the way the finger went, turned over or not', () => {
    for (const [i] of ALL.entries()) {
      const level = levelAt(i);
      for (const tall of [false, true]) {
        const { over, spots } = plotOf(level, tall);
        for (const dir of DIRS) {
          const { moved, from, to } = move(level, yardOf(level), across(dir, over));
          if (!moved) continue;
          const [a, b] = [spots[from], spots[to]];
          expect((b?.x ?? 0) - (a?.x ?? 0)).toBeCloseTo(AIM[dir].x);
          expect((b?.z ?? 0) - (a?.z ?? 0)).toBeCloseTo(AIM[dir].z);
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

describe('a tap', () => {
  const field = readLevel('k.b./...#');
  const yard = yardOf(field);

  it('walks to an open cell and steps to one beside the kid', () => {
    expect(tapOn(field, yard, 0)).toBeNull();
    expect(tapOn(field, yard, 1)).toEqual({ act: 'step', dir: 'R' });
    expect(tapOn(field, yard, 6)).toEqual({ act: 'walk', to: 6 });
    expect(tapOn(field, yard, 7)).toBeNull();
    expect(tapOn(field, yard, 3)).toBeNull();
  });

  it('walks up to a box, then pushes it', () => {
    expect(tapOn(field, yard, 2)).toEqual({ act: 'walk', to: 1 });
    expect(tapOn(field, after(field, 'R'), 2)).toEqual({ act: 'step', dir: 'R' });
  });
});

describe('the puppies found', () => {
  it('walk where the kid has walked', () => {
    const field = readLevel('k..../.....');
    expect(trailOf(field, '')).toEqual([]);
    expect(trailOf(field, 'rrd')).toEqual([2, 1, 0]);
    expect(trailOf(field, 'rrdlllu')).toHaveLength(4);
  });
});

describe('a barrel', () => {
  it('gets there when it says, never backwards', () => {
    for (const cells of [1, 2, 5, 7]) {
      let before = 0;
      for (let t = 0; t <= rollTime(cells); t += 0.01) {
        const now = rollAt(t, cells);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
      expect(rollAt(rollTime(cells), cells)).toBeCloseTo(cells, 6);
    }
  });
});
