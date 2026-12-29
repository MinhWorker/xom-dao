import { describe, expect, it } from 'vitest';
import { PULL } from '../server/game/model.js';
import { begin, newRun, step } from '../server/game/rules.js';
import { drawLength, nudge, pullBy, settle, spotAfter } from './aim.js';

const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y);

describe('aim', () => {
  it('pulls as far as the drag, and no further than the sling goes', () => {
    expect(pullBy(-100, 0, 100)).toEqual({ x: -PULL.most, y: 0 });
    expect(pullBy(-50, 0, 100)).toEqual({ x: -PULL.most / 2, y: 0 });
    expect(far(pullBy(-300, 400, 100))).toBeLessThan(PULL.most + 1);
    expect(pullBy(0, 0, 100)).toEqual({ x: 0, y: 0 });
  });

  it('asks for a way a thumb has on every window', () => {
    for (const [w, h] of [
      [568, 320],
      [1280, 720],
    ] as const) {
      const length = drawLength(w, h, 22);
      expect(length).toBeGreaterThan(80);
      expect(length).toBeLessThan(h * 0.5);
    }
  });

  it('turns and draws by keys within the sling', () => {
    expect(far(nudge({ x: -128, y: 0 }, 0, 20))).toBeCloseTo(PULL.most, 0);
    expect(far(nudge({ x: -30, y: 0 }, 0, -20))).toBeCloseTo(PULL.least, 0);
    expect(nudge({ x: -100, y: 0 }, 90, 0)).toEqual({ x: 0, y: -100 });
  });

  it('snaps to a hint nearby', () => {
    const hint = { x: -120, y: -40 };
    expect(settle({ x: -118, y: -43 }, hint)).toBe(hint);
    expect(settle({ x: -100, y: -40 }, hint)).toEqual({ x: -100, y: -40 });
  });

  it('knows where a fruit flies', () => {
    const state = newRun();
    begin(state, 0);
    const pull = { x: -90, y: -90 };
    step(state, [{ act: 'shoot', ...pull }], () => {});
    for (let i = 1; i < 30; i++) step(state, [], () => {});
    const fruit = state.bodies.find((b) => b.id === state.live?.id);
    const spot = spotAfter(pull, 30, 0);
    expect(Math.hypot((fruit?.x ?? 0) - spot.x, (fruit?.y ?? 0) - spot.y)).toBeLessThan(0.4);
  });
});
