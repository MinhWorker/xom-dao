import { describe, expect, it } from 'vitest';
import { centre, LAYER, layOut, pileSpot, placeAt, placeOf, spot, squareOf } from './layout.js';
import { drop, type Key, poseAt } from './motion.js';

const REGIONS = [
  { x: 10, y: 86, width: 824, height: 218 },
  { x: 24, y: 150, width: 1232, height: 420 },
  { x: 10, y: 160, width: 370, height: 480 },
];

describe('layout', () => {
  it.each(REGIONS)('keeps the board and every stone in its square in $width×$height', (region) => {
    const layout = layOut(region);
    const { board, stone } = layout;
    expect(board.x).toBeGreaterThanOrEqual(region.x - 0.01);
    expect(board.y).toBeGreaterThanOrEqual(region.y - 0.01);
    expect(board.y + board.height).toBeLessThanOrEqual(region.y + region.height + 0.01);
    for (let place = 0; place < 12; place++) {
      expect(placeAt(layout, centre(layout, place))).toBe(place);
      for (let slot = 0; slot < LAYER * 2; slot++) {
        const { x, y } = spot(layout, place, slot);
        for (const [dx, dy] of [
          [0, 0],
          [stone * 0.7, 0],
          [-stone * 0.7, 0],
          [0, stone * 0.7],
          [0, -stone * 0.7],
        ] as const)
          expect(placeAt(layout, { x: x + dx, y: y + dy })).toBe(place);
      }
    }
  });

  it('turns the ring half round for the second player', () => {
    expect(placeOf(6, 1)).toBe(0);
    expect(placeOf(5, 1)).toBe(11);
    for (let square = 0; square < 12; square++)
      for (const side of [0, 1] as const)
        expect(squareOf(placeOf(square, side), side)).toBe(square);
  });

  it('lays fifty taken stones on the leaf', () => {
    const layout = layOut(REGIONS[0] as (typeof REGIONS)[0]);
    const leaf = { x: 250, y: 8, width: 300, height: 72 };
    for (let slot = 0; slot < 50; slot++) {
      const { x, y } = pileSpot(leaf, layout, slot, false);
      expect(x).toBeGreaterThan(leaf.x);
      expect(x).toBeLessThan(leaf.x + leaf.width);
      expect(y).toBeGreaterThan(leaf.y);
      expect(y).toBeLessThan(leaf.y + leaf.height);
    }
  });
});

describe('motion', () => {
  it('starts and ends on its keys, and lands on the ground', () => {
    const track: Key[] = [
      { t: 0, x: 0, y: 0, h: 0, size: 1, by: 'glide' },
      { t: 100, x: 10, y: 0, h: 40, size: 1, by: 'glide' },
      { t: 200, x: 20, y: 0, h: 0, size: 1, by: 'fall' },
      { t: 300, x: 60, y: 0, h: 0, size: 0.8, by: 'fly', arc: 50 },
    ];
    expect(poseAt(track, -5)).toMatchObject({ x: 0, h: 0 });
    expect(poseAt(track, 100)).toMatchObject({ x: 10, h: 40 });
    expect(poseAt(track, 200).h).toBeCloseTo(0);
    expect(poseAt(track, 250).h).toBeCloseTo(50);
    expect(poseAt(track, 900)).toMatchObject({ x: 60, h: 0, size: 0.8 });
    expect(drop(0)).toBe(1);
    expect(drop(1)).toBeCloseTo(0);
  });
});
