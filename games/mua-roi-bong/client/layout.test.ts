import { describe, expect, it } from 'vitest';
import { WALL } from '../server/game/shadow.js';
import { FRAME, fromWall, layoutOf, project, toWall, viewOf } from './layout.js';

const WINDOWS = [
  [640, 360],
  [844, 390],
  [932, 430],
  [1024, 768],
  [1440, 900],
  [2560, 1080],
  [360, 640],
  [390, 844],
  [820, 1180],
] as const;
/** The Hub's corner, on phones and on large windows. */
const CORNERS = [
  [156, 52],
  [203, 68],
] as const;

describe.each(WINDOWS)('a window of %i × %i', (width, height) => {
  it.each(CORNERS)('keeps the screen off the Hub’s corner of %i × %i', (w, h) => {
    const { wall, tall, room, unit } = layoutOf(width, height, h);
    expect(wall.left).toBeGreaterThanOrEqual(FRAME - 0.01);
    expect(wall.left + wall.width).toBeLessThanOrEqual(width - FRAME + 0.01);
    expect(wall.top + wall.height).toBeLessThanOrEqual(height - FRAME + 0.01);
    if (wall.left + wall.width > width - w) expect(wall.top).toBeGreaterThanOrEqual(h);
    expect(unit).toBeGreaterThan(24);
    if (tall) expect(room.top).toBeGreaterThanOrEqual(wall.top + wall.height);
    else expect(room.width).toBeLessThanOrEqual(wall.left);
    expect(room.height).toBeGreaterThan(140);
    expect(room.width).toBeGreaterThan(230);
  });

  it('shows a thing before the lamp in the room', () => {
    const layout = layoutOf(width, height);
    const view = viewOf(layout, width, height);
    const { x, y } = project(view, width, height, [0, 0, 6]);
    expect(x).toBeCloseTo(layout.centre.x, 3);
    expect(y).toBeCloseTo(layout.centre.y, 3);
    // To the right on the screen is to the right in the room, or further off.
    expect(project(view, width, height, [1, 0, 6]).x).toBeGreaterThan(x);
    expect(project(view, width, height, [0, 1, 6]).y).toBeLessThan(y);
  });

  it('finds the point of the screen under a finger', () => {
    const layout = layoutOf(width, height);
    const spot = fromWall(layout, 2.5, -1.25);
    const back = toWall(layout, spot.x, spot.y);
    expect(back.x).toBeCloseTo(2.5);
    expect(back.y).toBeCloseTo(-1.25);
    expect(fromWall(layout, WALL.width / 2, 0).x).toBeCloseTo(layout.wall.left + layout.wall.width);
  });
});
