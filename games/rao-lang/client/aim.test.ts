import { describe, expect, it } from 'vitest';
import { CELLS, type Edge, SLOTS } from '../server/game/model.js';
import { slotAt, startOf } from '../server/game/rules.js';
import { aimAt, cellSpot, slotSpot, turned } from './aim.js';

const EDGES: Edge[] = [0, 1, 2, 3];

describe('the yard from a player’s side', () => {
  it('has their start at the bottom', () => {
    for (const edge of EDGES) expect(cellSpot(startOf(edge), edge)).toEqual({ x: 0, z: 4 });
  });

  it('turns back and forth', () => {
    expect(turned(turned({ x: 1, z: 3 }, 1), -1)).toEqual({ x: 1, z: 3 });
  });

  it('finds every plot that can be stepped on, and every fence, where they are drawn', () => {
    for (const viewer of EDGES) {
      for (let cell = 0; cell < CELLS; cell++)
        expect(aimAt(cellSpot(cell, viewer), viewer, [cell])).toEqual({ cell });
      for (let slot = 0; slot < SLOTS; slot++) {
        const { x, z, upright } = slotSpot(slot, viewer);
        // A little off the middle along the fence, where the two ways to stand differ.
        const at = upright ? { x, z: z + 0.3 } : { x: x + 0.3, z };
        expect(aimAt(at, viewer, [])).toEqual({ slot });
      }
    }
  });

  it('means the gap near a lit plot’s side, and nothing outside', () => {
    const { x, z } = cellSpot(40, 0);
    expect(aimAt({ x: x + 0.42, z: z + 0.1 }, 0, [40])).toEqual({ slot: slotAt(4, 4, true) });
    expect(aimAt({ x: 5.5, z: 0 }, 0, [])).toBeNull();
  });
});
