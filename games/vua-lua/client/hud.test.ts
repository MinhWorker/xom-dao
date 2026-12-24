import { describe, expect, it } from 'vitest';
import { ITEM_IDS, NODE_IDS, TREE } from '../server/game/content.js';
import { decide, hands } from '../server/game/player.js';
import { newRun, step } from '../server/game/rules.js';
import { brief, fullness, shelfKey, shelvesOf } from './goods.js';
import { PARTS, pagesOf, partsOf } from './parts.js';
import { Pool, Tally } from './tally.js';
import { SPOTS, TREE_BOX, treeSvg } from './tree-art.js';

describe('the parts of the screen', () => {
  it('start with next to nothing', () => {
    expect([...partsOf(newRun(1))]).toEqual(['goal']);
    expect(pagesOf(newRun(1))).toEqual([]);
  });

  it('come one after the other and never go again', () => {
    for (const seed of [1, 2]) {
      const state = newRun(seed);
      let had = partsOf(state);
      let pages = pagesOf(state);
      const steps: number[] = [];
      for (let tick = 0; tick < 4500; tick++) {
        step(
          state,
          tick % 5 ? [] : [...hands(state, 1), ...(tick % 10 ? [] : decide(state))],
          () => {},
        );
        if (tick % 10) continue;
        const parts = partsOf(state);
        expect([...had].filter((part) => !parts.has(part))).toEqual([]);
        expect(pages.filter((page) => !pagesOf(state).includes(page))).toEqual([]);
        if (parts.size > had.size) steps.push(parts.size - had.size);
        had = parts;
        pages = pagesOf(state);
      }
      expect(had.size).toBe(PARTS.length);
      expect(pages).toHaveLength(6);
      expect(steps.length).toBeGreaterThanOrEqual(4);
    }
  }, 30_000);

  it('are all there for a farm that has come far, or a second generation', () => {
    expect(partsOf({ ...newRun(1), level: 3 }).size).toBe(PARTS.length);
    expect(partsOf({ ...newRun(1), born: 2 }).size).toBe(PARTS.length);
  });

  it('show the goods and the purse before anything can be sold or bought', () => {
    const state = { ...newRun(1), known: ['lua-te' as const] };
    for (const part of ['goods', 'purse', 'book'] as const)
      expect(partsOf(state).has(part)).toBe(true);
    expect(pagesOf(state)).toContain('cho');
  });
});

describe('the goods', () => {
  it('ask for more room when the store holds a digit more', () => {
    const state = newRun(1);
    const small = shelfKey(state);
    state.ups.kho = 1;
    expect(shelfKey(state)).toBe(small);
    state.ups.kho = 6;
    expect(shelfKey(state)).not.toBe(small);
  });

  it('have one place each, which no new good moves', () => {
    const known: (typeof ITEM_IDS)[number][] = [];
    for (const item of [...ITEM_IDS].reverse()) {
      const before = shelvesOf(known);
      known.push(item);
      const after = shelvesOf(known);
      for (const [i, shelf] of before.entries())
        expect(after[i]?.slice(0, shelf.length)).toEqual(shelf);
      expect(after.flat()).toHaveLength(known.length);
    }
    expect(Math.max(...shelvesOf(known).map((shelf) => shelf.length))).toBeLessThanOrEqual(11);
  });

  it('say when the store is nearly full', () => {
    expect([10, 85, 100, 104].map((n) => fullness(n, 100))).toEqual(['', 'near', 'full', 'full']);
    expect([7.4, 9999, 12_345].map(brief)).toEqual(['7', '9999', '12k']);
  });
});

describe('numbers on the move', () => {
  it('hold back what is still on its way', () => {
    const tally = new Tally<string>();
    tally.set('tien', 100);
    tally.snap();
    tally.send('tien', 50);
    tally.set('tien', 150);
    tally.step(1);
    expect(tally.shown('tien')).toBe(100);
    tally.land('tien', 50);
    expect(tally.step(0.05)).toBe(true);
    expect(tally.shown('tien')).toBeGreaterThan(100);
    for (let i = 0; i < 60; i++) tally.step(0.05);
    expect(tally.shown('tien')).toBe(150);
    expect(tally.step(0.05)).toBe(false);
  });

  it('show the first change at once and pool those that follow', () => {
    const pool = new Pool<null>(1);
    pool.add('a', 2, null);
    expect(pool.step(0.1)).toEqual([{ key: 'a', n: 2, more: null }]);
    pool.add('a', 3, null);
    pool.add('a', 4, null);
    expect(pool.step(0.5)).toEqual([]);
    expect(pool.step(0.6)).toEqual([{ key: 'a', n: 7, more: null }]);
  });
});

describe('the drawn tree', () => {
  it('has room between its nodes and stays inside its picture', () => {
    for (const [i, id] of NODE_IDS.entries()) {
      const [x, y] = SPOTS[id];
      expect(x - 60).toBeGreaterThan(TREE_BOX.left);
      expect(x + 60).toBeLessThan(TREE_BOX.right);
      expect(y - 60).toBeGreaterThan(TREE_BOX.top);
      for (const other of NODE_IDS.slice(i + 1)) {
        const [ox, oy] = SPOTS[other];
        const apart = Math.abs(ox - x) >= 118 || Math.abs(oy - y) >= 124;
        expect(apart, `${id} and ${other}`).toBe(true);
      }
    }
  });

  it('draws a branch and a crown for each', () => {
    const svg = treeSvg();
    for (const id of NODE_IDS) expect(svg.split(`data-node="${id}"`), id).toHaveLength(3);
    expect(Object.keys(TREE)).toHaveLength(NODE_IDS.length);
  });
});
