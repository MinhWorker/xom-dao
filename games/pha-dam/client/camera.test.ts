import { describe, expect, it } from 'vitest';
import { ALL } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { castleOf, follow, framed, reach, toScreen, wholeOf } from './camera.js';

const WINDOWS = [
  [568, 320],
  [844, 390],
  [1280, 720],
  [1024, 768],
] as const;

describe('camera', () => {
  it('shows the sling and every castle whole, in every window', () => {
    for (const [width, height] of WINDOWS)
      ALL.forEach((_, i) => {
        const { bodies, shelves } = levelAt(i);
        const camera = framed(wholeOf(bodies, shelves), width, height);
        for (const p of [{ x: -1.5, y: 0 }, { x: 0, y: 2.5 }, ...bodies]) {
          const { x, y } = toScreen(camera, p.x, p.y, width, height);
          expect(x > 0 && x < width && y > 0 && y < height, `level ${i + 1} at ${width}`).toBe(
            true,
          );
        }
      });
  });

  it('goes after a fruit that leaves the castle', () => {
    const camera = framed(castleOf(levelAt(0).bodies), 844, 390);
    const moved = reach(camera, 60, 40, 844, 390);
    const { x, y } = toScreen(moved, 60, 40, 844, 390);
    expect(x < 844 && y > 0).toBe(true);
    expect(reach(camera, camera.x, camera.y, 844, 390)).toEqual(camera);
  });

  it('comes to rest where it goes', () => {
    const to = { x: 20, y: 5, scale: 30 };
    let camera = { x: 6, y: 4, scale: 20 };
    for (let i = 0; i < 300; i++) camera = follow(camera, to, 1 / 60, 4);
    expect(camera).toEqual(to);
  });
});
