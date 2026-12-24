import { describe, expect, it } from 'vitest';
import { FIELD } from '../server/game/tuning.js';
import { clock, money, number, span } from './format.js';
import { BUILDING_IDS, buildingAt, cameraOf, hit, plotAt, VIEWS } from './places.js';

describe('places', () => {
  it('finds each plot and building where it is drawn', () => {
    for (let i = 0; i < FIELD.plots; i++) {
      const { x, y } = plotAt(i);
      expect(hit(x, y, FIELD.plots)).toEqual({ plot: i });
    }
    for (const id of BUILDING_IDS) {
      const { x, y } = buildingAt(id);
      expect(hit(x, y - 10, FIELD.plots)).toEqual({ building: id });
    }
  });

  it('lays the field straight: rows to the right, then downwards', () => {
    for (let i = 0; i < FIELD.plots; i++) {
      const { x, y } = plotAt(i);
      if (i % 4) expect([x > plotAt(i - 1).x, y]).toEqual([true, plotAt(i - 1).y]);
      if (i > 3) expect([x, y > plotAt(i - 4).y]).toEqual([plotAt(i - 4).x, true]);
    }
  });

  it('offers only the next plot for sale', () => {
    expect(hit(plotAt(3).x, plotAt(3).y, 3)).toEqual({ plot: 3 });
    expect(hit(plotAt(4).x, plotAt(4).y, 3)).toBeNull();
  });

  it('fits the whole field between the panels of every window', () => {
    for (const free of [
      { left: 184, right: 836, top: 54, bottom: 334 },
      { left: 184, right: 514, top: 54, bottom: 334 },
      { left: 232, right: 1050, top: 60, bottom: 820 },
      { left: 6, right: 384, top: 200, bottom: 560 },
    ]) {
      const { x, y, scale } = cameraOf('ruong', free);
      const box = VIEWS.ruong;
      expect((box.left - x) * scale).toBeGreaterThanOrEqual(free.left - 0.01);
      expect((box.right - x) * scale).toBeLessThanOrEqual(free.right + 0.01);
      expect((box.top - y) * scale).toBeGreaterThanOrEqual(free.top - 0.01);
      expect((box.bottom - y) * scale).toBeLessThanOrEqual(free.bottom + 0.01);
    }
  });
});

describe('format', () => {
  it('writes money and time the Vietnamese way', () => {
    expect([3.2, 12, 950.9, 1250, 45_000, 3_450_000].map(money)).toEqual([
      '3,2k',
      '12k',
      '950k',
      '1,2tr',
      '45tr',
      '3,4 tỷ',
    ]);
    expect(number(1234567)).toBe('1.234.567');
    expect(clock(64.2)).toBe('1:05');
    expect(span(11520)).toBe('3 giờ 12 phút');
  });
});
