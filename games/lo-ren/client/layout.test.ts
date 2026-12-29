import { describe, expect, it } from 'vitest';
import { KINDS } from '../server/game/model.js';
import { along, bench } from './layout.js';

const SIZES = [
  [844, 390],
  [640, 360],
  [390, 844],
  [1440, 900],
] as const;

describe('the bench', () => {
  it('keeps the metal and the gauge in the window and clear of the hub', () => {
    const hub = { width: 156, height: 52 };
    for (const [w, h] of SIZES)
      for (const kind of KINDS) {
        const at = bench(w, h, hub, kind);
        expect(at.x).toBeGreaterThanOrEqual(0);
        expect(at.x + at.long).toBeLessThanOrEqual(w);
        expect(at.gauge.x).toBeGreaterThanOrEqual(0);
        expect(at.gauge.y).toBeGreaterThanOrEqual(hub.height);
        expect(at.gauge.y + at.gauge.h).toBeLessThan(at.y);
      }
  });

  it('reads where a press lies on the metal', () => {
    const at = bench(844, 390, { width: 156, height: 52 }, 'kiem');
    expect(along(at, at.x)).toBe(0);
    expect(along(at, at.x + at.long / 2)).toBe(500);
    expect(along(at, at.x + at.long * 1.05)).toBe(1000);
    expect(along(at, at.x - at.long * 0.2)).toBeNull();
  });
});
