import { describe, expect, it } from 'vitest';
import { DIRS } from '../server/game/lot.js';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { across, cellAt, cellUnder, siteOf, swipeOf, wayOut } from './layout.js';
import { farAfter, timeFor, Way } from './motion.js';

const LEVELS = ALL.map((_, i) => levelAt(i));

describe('the site', () => {
  it('has room for every customer and waiting place of every level', () => {
    for (const level of LEVELS) {
      const { queue, bays, box, keeper, ring } = siteOf(level);
      expect(queue).toHaveLength(level.queue.length);
      for (const p of [...queue, ...bays, keeper]) {
        expect(p.x).toBeGreaterThan(ring.x);
        expect(p.x).toBeLessThan(box.right);
        expect(p.z).toBeGreaterThan(box.top);
        expect(p.z).toBeLessThan(box.bottom);
      }
      for (const [i, a] of queue.entries()) {
        for (const b of queue.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5);
        expect(Math.hypot(a.x - keeper.x, a.z - keeper.z)).toBeGreaterThan(0.6);
      }
    }
  });

  it('finds a cell under a point', () => {
    for (const level of LEVELS.slice(0, 5)) {
      const site = siteOf(level);
      for (let cell = 0; cell < level.width * level.height; cell++)
        expect(cellUnder(site, cellAt(site, cell))).toBe(cell);
      expect(cellUnder(site, { x: site.half.x + 0.1, z: 0 })).toBe(-1);
    }
  });

  it('leads out by every side to the same street', () => {
    const site = siteOf(LEVELS[0] as (typeof LEVELS)[number]);
    for (const dir of DIRS) {
      const way = new Way(wayOut(site, cellAt(site, 5), dir, 1));
      expect(way.at(0)).toEqual(cellAt(site, 5));
      const end = way.at(way.length);
      expect(end.x).toBeCloseTo(site.ring.x);
      expect(end.z).toBeCloseTo(1);
    }
  });
});

describe('fingers', () => {
  it('point one of four ways, turned with the lot', () => {
    expect(swipeOf(30, 4)).toBe('R');
    expect(swipeOf(-3, -40)).toBe('U');
    expect(swipeOf(10, 0)).toBeNull();
    expect(swipeOf(30, 28)).toBeNull();
    expect(across('D', false)).toBe('D');
    expect(across('D', true)).toBe('L');
  });
});

it('drives as far as it should in its time', () => {
  for (const far of [0.5, 1, 3, 9]) {
    expect(farAfter(timeFor(far), far)).toBeCloseTo(far);
    expect(farAfter(timeFor(far) * 0.6, far)).toBeLessThan(far);
  }
});
