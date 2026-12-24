import { describe, expect, it } from 'vitest';
import { type Box, beside, GAP, shared } from './beside.js';

const ROOM: Box = { x: 6, y: 58, w: 832, h: 326 };
const CARD = { w: 248, h: 180 };
const at = (x: number, y: number): Box => ({ x: x - 40, y: y - 40, w: 80, h: 90 });

describe('a card beside what was tapped', () => {
  it('lies in the window and never over the thing itself', () => {
    for (const room of [ROOM, { x: 6, y: 58, w: 378, h: 780 }])
      for (let x = room.x + 40; x < room.x + room.w; x += 37)
        for (let y = room.y + 40; y < room.y + room.h; y += 31) {
          const { x: left, y: top, side, tail } = beside(at(x, y), CARD, room);
          const box = { x: left, y: top, ...CARD };
          expect(shared(box, at(x, y)), `${x}, ${y}`).toBe(0);
          expect(shared(box, room)).toBeCloseTo(CARD.w * CARD.h);
          expect(tail).toBeGreaterThan(0);
          expect(tail).toBeLessThan(side === 'left' || side === 'right' ? CARD.h : CARD.w);
        }
  });

  it('is next to it, on the side with least to hide', () => {
    const thing = at(400, 220);
    const right = beside(thing, CARD, ROOM);
    expect(right).toMatchObject({ side: 'right', x: thing.x + thing.w + GAP });
    const taken = [{ x: 460, y: 60, w: 300, h: 320 }];
    expect(beside(thing, CARD, ROOM, taken).side).toBe('left');
  });
});
