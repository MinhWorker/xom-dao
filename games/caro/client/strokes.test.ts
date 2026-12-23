import { describe, expect, it } from 'vitest';
import {
  doodleOf,
  drawWord,
  inkAt,
  markOf,
  ringOf,
  seedOf,
  strikeOf,
  timesOf,
  tipAt,
  type Writing,
} from './strokes.js';

const cells = Array.from({ length: 225 }, (_, i) => ({
  x: (i % 15) - 3,
  y: Math.floor(i / 15) - 3,
}));
const reach = ({ strokes }: Writing) =>
  Math.max(...strokes.flat().map(([x, y, w]) => Math.max(Math.abs(x), Math.abs(y)) + w / 2));

describe('marks by hand', () => {
  it('writes a cell the same way every time, and its neighbours differently', () => {
    const [a, b] = [seedOf({ x: 4, y: 4 }), seedOf({ x: 5, y: 4 })];
    expect(markOf('X', a)).toEqual(markOf('X', a));
    expect(markOf('X', a)).not.toEqual(markOf('X', b));
    expect(new Set(cells.map(seedOf)).size).toBe(cells.length);
  });

  it('keeps every mark, ring and doodle inside its cell', () => {
    for (const cell of cells) {
      const seed = seedOf(cell);
      expect(reach(markOf('X', seed))).toBeLessThan(0.5);
      expect(reach(markOf('O', seed))).toBeLessThan(0.5);
      expect(reach(ringOf(seed))).toBeLessThan(0.56);
      for (const kind of [0, 1, 2, 3]) expect(reach(doodleOf(kind, seed))).toBeLessThan(0.55);
    }
  });

  it('strikes from before the first of the five to past the last', () => {
    const line = strikeOf(4, -4, 9).strokes[0] ?? [];
    const [first, last] = [line[0], line[line.length - 1]];
    expect(first?.[0]).toBeLessThan(0);
    expect(first?.[1]).toBeGreaterThan(0);
    expect(last?.[0]).toBeGreaterThan(4);
    expect(last?.[1]).toBeLessThan(-4);
  });
});

describe('the pen and its ink', () => {
  const all = [markOf('X', 5), markOf('O', 5), ...drawWord(), doodleOf(1, 5)];

  it('writes the strokes one after another, all of them by the end', () => {
    for (const writing of all) {
      const spans = timesOf(writing);
      spans.forEach(({ from, to }, i) => {
        expect(to).toBeGreaterThan(from);
        expect(from).toBeGreaterThanOrEqual(spans[i - 1]?.to ?? 0);
      });
      expect(inkAt(writing, 0).every((k) => k === 0)).toBe(true);
      expect(inkAt(writing, 1).every((k) => k === 1)).toBe(true);
    }
  });

  it('has the tip where the ink ends, and lifts it only between strokes', () => {
    for (const writing of all) {
      const spans = timesOf(writing);
      for (let t = 0; t <= 1; t += 0.01) {
        const writingNow = spans.some(({ from, to }) => t > from && t < to);
        const { up } = tipAt(writing, t);
        if (writingNow) expect(up).toBe(0);
        else expect(up).toBeGreaterThanOrEqual(0);
      }
      const last = writing.strokes[writing.strokes.length - 1] ?? [];
      const end = tipAt(writing, 1);
      expect(end.x).toBeCloseTo(last[last.length - 1]?.[0] ?? Number.NaN);
      expect(end.y).toBeCloseTo(last[last.length - 1]?.[1] ?? Number.NaN);
    }
  });
});
