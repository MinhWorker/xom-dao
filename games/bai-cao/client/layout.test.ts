import { HUB_CORNER } from '@xomdao/bridge';
import { describe, expect, it } from 'vitest';
import {
  CARD_H,
  CARD_W,
  cardSpot,
  edgeAt,
  layoutTable,
  platePlace,
  ROUND,
  type SeatSpot,
} from './layout.js';

/** A phone lying down and upright, a tablet and two monitors. */
const WINDOWS = [844 / 390, 390 / 844, 1024 / 768, 768 / 1024, 1280 / 720, 2560 / 1080];

/** The box a seat's open hand covers. */
const handOf = (s: SeatSpot) => {
  const [w, h] = [s.gap + (CARD_W * s.scale) / 2, (CARD_H * s.scale) / 2];
  return { left: s.x - w, right: s.x + w, top: s.z - h, bottom: s.z + h };
};
const apart = (a: ReturnType<typeof handOf>, b: ReturnType<typeof handOf>) =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

describe('the table', () => {
  it('keeps hands, bets and the deck apart and on the felt, for any window and seats', () => {
    for (const aspect of WINDOWS)
      for (const count of [2, 3, 4]) {
        const t = layoutTable(aspect, count, 0);
        const chip = 0.44;
        const things = [
          ...t.seats.map(handOf),
          ...t.seats.map(({ bet }) => ({
            left: bet.x - chip,
            right: bet.x + chip,
            top: bet.z - chip,
            bottom: bet.z + chip,
          })),
          {
            left: t.deck.x - 0.51,
            right: t.deck.x + 0.51,
            top: t.deck.z - 0.72,
            bottom: t.deck.z + 0.72,
          },
        ];
        for (const [i, a] of things.entries()) {
          for (const x of [a.left, a.right])
            for (const z of [a.top, a.bottom])
              expect(Math.abs(x / t.a) ** ROUND + Math.abs(z / t.b) ** ROUND).toBeLessThan(1);
          for (const b of things.slice(i + 1))
            expect(apart(a, b), `${aspect} ${count} ${i}`).toBe(true);
        }
      }
  });

  it('seats the viewer nearest and the next to play on their right', () => {
    const t = layoutTable(1.8, 4, 2);
    expect(t.seats.map((s) => s.side)).toEqual(['far', 'left', 'near', 'right']);
    expect(layoutTable(1.8, 2, 1).seats.map((s) => s.side)).toEqual(['far', 'near']);
  });

  it('turns an open card to face the viewer, wherever it lies', () => {
    for (const seat of layoutTable(1.8, 4, 0).seats) {
      expect(Math.abs(cardSpot(seat, 1, true).yaw)).toBeLessThan(0.01);
      expect(cardSpot(seat, 0, true).x).toBeLessThan(cardSpot(seat, 2, true).x);
    }
  });

  it('puts the edge on the oval, and further out when asked', () => {
    const p = edgeAt(8, 5, 0.7);
    expect(Math.abs(p.x / 8) ** ROUND + Math.abs(p.z / 5) ** ROUND).toBeCloseTo(1);
    const q = edgeAt(8, 5, 0.7, 0.5);
    expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeCloseTo(0.5);
  });
});

describe('plates', () => {
  it("stay in the window and clear of the Hub's corner", () => {
    const size = { w: 844, h: 390 };
    const plate = { w: 136, h: 44 };
    const hand = { left: 760, right: 840, top: 4, bottom: 60 };
    const at = platePlace('right', false, hand, plate, size);
    expect(at.x + plate.w).toBeLessThanOrEqual(size.w - 8);
    expect(at.y).toBeGreaterThanOrEqual(HUB_CORNER.height);
  });
});
