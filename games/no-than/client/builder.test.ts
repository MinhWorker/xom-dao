import { describe, expect, it } from 'vitest';
import { cellOf } from '../server/game/field.js';
import type { State } from '../server/game/model.js';
import { buildCost, mostOf } from '../server/game/power.js';
import { newRun, step } from '../server/game/rules.js';
import { Builder, between } from './builder.js';

const day = (cash: number): State => {
  const state = newRun(3);
  Object.assign(state.ups, { luy: 1, go: 1, choi: 1 });
  state.cash = cash;
  return state;
};

describe('building by hand', () => {
  it('goes over every cell between two', () => {
    expect(between(cellOf(6, 2), cellOf(6, 5))).toHaveLength(4);
    expect(between(cellOf(6, 2), cellOf(10, 3))).toHaveLength(5);
    expect(between(cellOf(6, 2), cellOf(6, 2))).toEqual([cellOf(6, 2)]);
  });

  it('bills what the rules then take', () => {
    const state = day(1000);
    const builder = new Builder();
    builder.take('luy');
    builder.press(state, cellOf(6, 2));
    builder.over(cellOf(6, 6));
    const { sum, paid } = builder.bill(state);
    expect(paid).toBe(5);
    step(state, [{ act: 'build', id: 'luy', at: builder.release(state, false) }], () => {});
    expect(state.lands).toHaveLength(5);
    expect(state.cash).toBe(1000 - sum);
  });

  it('stops where the money ends', () => {
    const state = day(0);
    state.cash = buildCost(state, 'luy');
    const builder = new Builder();
    builder.take('luy');
    builder.press(state, cellOf(6, 2));
    builder.over(cellOf(6, 6));
    expect(builder.bill(state).paid).toBe(1);
    expect(builder.plan(state).refused.size).toBe(4);
    expect(builder.release(state, false)).toHaveLength(1);
  });

  it('stops where no more may stand', () => {
    const state = day(5000);
    const builder = new Builder();
    builder.take('luy');
    builder.press(state, cellOf(6, 1));
    builder.over(cellOf(6, 11));
    const most = mostOf(state, 'luy');
    expect(builder.bill(state).paid).toBe(most);
    expect(builder.plan(state).refused.size).toBe(11 - most);
    const at = builder.release(state, false);
    step(state, [{ act: 'build', id: 'luy', at }], () => {});
    expect(state.lands).toHaveLength(most);
    expect(state.cash).toBeLessThan(5000);
  });

  it('puts a tower on a mound, and picks what already stands', () => {
    const state = day(5000);
    const at = cellOf(6, 4);
    step(state, [{ act: 'build', id: 'go', at: [at] }], () => {});
    const builder = new Builder();
    builder.take('choi');
    expect(builder.fits(state, at)).toBe(true);
    step(state, [{ act: 'build', id: 'choi', at: [at] }], () => {});
    expect(builder.fits(state, at)).toBe(false);
    builder.press(state, at);
    expect(builder.picked).toBe(at);
    expect(builder.release(state, false)).toEqual([]);
  });

  it('clears with the spade and tells what comes back', () => {
    const state = day(100);
    step(state, [{ act: 'build', id: 'luy', at: [cellOf(6, 2), cellOf(6, 3)] }], () => {});
    const builder = new Builder();
    builder.take('raze');
    builder.press(state, cellOf(6, 2));
    expect(builder.bill(state).sum).toBeGreaterThan(0);
    expect(builder.release(state, false)).toEqual([cellOf(6, 2)]);
  });
});
