import { describe, expect, it } from 'vitest';
import { GROW, MAX_SIDE, START_SIDE } from '../server/game/model.js';
import { type Box, lookAt, MARGIN, meets, merge, planOf, type Rest } from './layout.js';
import { openAt, unfoldMs } from './paper.js';

/** The space between the cards, as the page leaves it in these windows. */
const SPACES: [name: string, space: Box, portrait: boolean, small: number][] = [
  ['a desktop', { x: 206, y: 8, w: 868, h: 704 }, false, 720],
  ['a phone on its side', { x: 147, y: 8, w: 550, h: 374 }, false, 390],
  ['a phone', { x: 12, y: 78, w: 366, h: 688 }, true, 390],
  ['a small phone', { x: 12, y: 78, w: 296, h: 412 }, true, 320],
];
const SIDES = [START_SIDE, START_SIDE + GROW, MAX_SIDE];

const lying = ({ x, y, turn }: Rest, long: number): Box => {
  const [ex, ey] = [x + Math.cos(turn) * long, y + Math.sin(turn) * long];
  const by = long * 0.045;
  return {
    x: Math.min(x, ex) - by,
    y: Math.min(y, ey) - by,
    w: Math.abs(ex - x) + by * 2,
    h: Math.abs(ey - y) + by * 2,
  };
};

describe.each(SPACES)('the plan for %s', (_, space, portrait, small) => {
  const plan = planOf(space, portrait, small);

  it('fits every sheet between the pens', () => {
    for (const cols of SIDES)
      for (const rows of SIDES) {
        const { cell, ox, oy } = lookAt({ left: -3, top: 0, cols, rows }, plan.room);
        expect(cell).toBeGreaterThan(16);
        const sheet = {
          x: ox + (-3 - MARGIN) * cell,
          y: oy - MARGIN * cell,
          w: (cols + MARGIN * 2) * cell,
          h: (rows + MARGIN * 2) * cell,
        };
        expect(sheet.x).toBeGreaterThanOrEqual(plan.room.x - 1);
        expect(sheet.y).toBeGreaterThanOrEqual(plan.room.y - 1);
        expect(sheet.x + sheet.w).toBeLessThanOrEqual(plan.room.x + plan.room.w + 1);
        expect(sheet.y + sheet.h).toBeLessThanOrEqual(plan.room.y + plan.room.h + 1);
      }
  });

  it('lays both pens beside the sheet, inside the space', () => {
    for (const rest of [plan.mine, plan.theirs]) {
      const pen = lying(rest, plan.long);
      expect(meets(pen, plan.room)).toBe(false);
      expect(pen.x).toBeGreaterThanOrEqual(space.x - 1);
      expect(pen.x + pen.w).toBeLessThanOrEqual(space.x + space.w + 1);
      expect(pen.y).toBeGreaterThanOrEqual(space.y - 1);
      expect(pen.y + pen.h).toBeLessThanOrEqual(space.y + space.h + 1);
    }
  });
});

describe('merge', () => {
  it('joins boxes that overlap and drops those off the canvas', () => {
    const within = { width: 100, height: 100 };
    const boxes = merge(
      [
        { x: 10, y: 10, w: 10, h: 10 },
        { x: 15, y: 15, w: 10, h: 10 },
        { x: 60, y: 60, w: 5, h: 5 },
        { x: 200, y: 0, w: 5, h: 5 },
      ],
      within,
    );
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toEqual({ x: 9, y: 9, w: 17, h: 17 });
  });
});

describe('unfolding', () => {
  const sheet = (cols: number, rows: number) => ({ left: 0, top: 0, cols, rows });

  it('opens a corner one flap after the other, and takes longer for it', () => {
    const [from, to] = [sheet(9, 9), sheet(12, 12)];
    expect(openAt(from, to, 0.5)).toEqual({ x: 1, y: 0 });
    expect(openAt(from, to, 1)).toEqual({ x: 1, y: 1 });
    expect(unfoldMs(from, to)).toBeGreaterThan(unfoldMs(from, sheet(12, 9)));
    expect(openAt(from, sheet(12, 9), 0.5).x).toBe(0.5);
  });
});
