import { describe, expect, it } from 'vitest';
import { ASH, RAWS, RECIPES } from './content.js';
import { HerbGame } from './HerbGame.js';
import { type Event, type Input, KEEP_TRIED, POINTS, type State } from './model.js';
import { hasItem, isNear, judge, nameOf, newRun, step, total, won } from './rules.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const brew = (id: string, change: Partial<Extract<Input, { act: 'brew' }>> = {}): Input => {
  const r = RECIPES.find((it) => it.id === id);
  if (!r) throw new Error(id);
  const { base, fire, time } = r;
  const items = r.items.length ? [...r.items] : ['nep'];
  return { act: 'brew', base, fire, time, items, ...change };
};
const verdict = (events: Event[]) => events.map((e) => e.kind === 'brew' && e.verdict)[0];

describe('the notebook', () => {
  it('has recipes that differ, of known ingredients', () => {
    const ids = [...RAWS, ...RECIPES].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = RECIPES.map((r) => [r.base, r.fire, r.time, ...[...r.items].sort()].join());
    expect(new Set(keys).size).toBe(keys.length);
    for (const r of RECIPES) {
      for (const id of r.items) expect(nameOf(id), `${r.id}: ${id}`).not.toBe('');
      expect(r.items.length).toBeLessThanOrEqual(4);
      expect(r.id === ASH || r.items.length > 0).toBe(true);
      expect([r.base, r.fire, r.time].join() === 'kho,3,2').toBe(r.id === ASH);
    }
  });

  it('uses every ingredient and everything prepared', () => {
    const used = new Set(RECIPES.flatMap((r) => r.items));
    for (const { id } of RAWS) expect(used, id).toContain(id);
    for (const { id, sort } of RECIPES) expect(used.has(id), id).toBe(sort === 'che');
  });

  it('never runs dry: something new can be made until all is found, with a few to choose from', () => {
    const state = newRun();
    while (!won(state)) {
      const near = RECIPES.filter((r) => isNear(state, r));
      const left = RECIPES.length - state.found.length;
      expect(near.length, `after ${state.found.length}`).toBeGreaterThanOrEqual(Math.min(left, 1));
      // The one that opens the least comes first: the worst order to find them in.
      near.sort((a, b) => Number(a.sort === 'che') - Number(b.sort === 'che'));
      const next = near[0];
      if (!next) throw new Error('stuck');
      expect(verdict(play(state, brew(next.id)))).toEqual({ kind: 'new', id: next.id });
    }
    expect(total(state)).toBe(RECIPES.length * POINTS);
    expect(new HerbGame().over(state)).toBe(true);
  });
});

describe('a brew', () => {
  it('finds a recipe once', () => {
    const state = newRun();
    expect(verdict(play(state, brew('tra-gung')))).toEqual({ kind: 'new', id: 'tra-gung' });
    expect(verdict(play(state, brew('tra-gung')))).toEqual({ kind: 'known', id: 'tra-gung' });
    expect(state.found).toEqual(['tra-gung']);
    expect(state.tried).toHaveLength(1);
    expect(state.brews).toBe(2);
  });

  it('does not care for the order of its ingredients', () => {
    expect(verdict(play(newRun(), brew('tra-gung', { items: ['duong', 'gung'] })))).toMatchObject({
      kind: 'new',
    });
  });

  it('says what is wrong, one thing at a time', () => {
    const state = newRun();
    const wrong = (id: string, change: object) => verdict(play(state, brew(id, change)));
    expect(wrong('ruou-ky-tu', { base: 'dau', fire: 2 })).toEqual({ kind: 'base' });
    expect(wrong('ruou-ky-tu', { fire: 2, time: 0 })).toEqual({ kind: 'fire', much: true });
    expect(wrong('ruou-ky-tu', { time: 0 })).toEqual({ kind: 'time', much: false });
    expect(wrong('khuong-tao', { items: ['tao-do', 'cam-thao'] })).toEqual({ kind: 'less' });
    expect(wrong('ruou-ky-tu', { items: ['ky-tu', 'nep'] })).toEqual({ kind: 'more' });
    expect(wrong('ruou-ky-tu', { items: ['que', 'cuc', 'nep', 'duong'] })).toEqual({
      kind: 'none',
    });
  });

  it('turns anything to ash in a dry pot on a big fire for long', () => {
    expect(verdict(play(newRun(), brew(ASH, { items: ['que', 'cuc'] })))).toEqual({
      kind: 'new',
      id: ASH,
    });
  });

  it('takes only what is at hand, each once', () => {
    const state = newRun();
    expect(play(state, brew('che-dau-xanh'))).toEqual([]);
    expect(play(state, brew('men'))).toEqual([]);
    expect(play(state, brew('tra-gung', { items: ['gung', 'gung'] }))).toEqual([]);
    play(state, brew('tra-gung'));
    expect(hasItem(state, 'tra-gung')).toBe(false);
    play(state, brew('gao-rang'));
    expect(hasItem(state, 'gao-rang')).toBe(true);
  });

  it('brings new ingredients', () => {
    const state = newRun();
    const events = play(state, ...['tra-gung', 'mut-gung', 'tra-cuc', 'xoi'].map((id) => brew(id)));
    expect(events.at(-1)).toMatchObject({ raws: ['dau-xanh', 'sen'] });
  });

  it('says nothing of a recipe whose ingredients are not all at hand', () => {
    const state = newRun();
    const pot = { base: 'nuoc', fire: 2, time: 2, items: ['duong', 'cuc', 'que'] } as const;
    expect(judge(state, { ...pot, items: [...pot.items] })).toEqual({ kind: 'none' });
  });

  it('keeps a short list of what was tried', () => {
    const state = newRun();
    const items = RAWS.filter((r) => !r.at).map((r) => r.id);
    for (const a of items)
      for (const b of items) if (a < b) play(state, brew('tra-gung', { items: [a, b], fire: 3 }));
    for (const a of items)
      for (const time of [0, 1]) play(state, brew('xoi', { items: [a], time }));
    expect(state.tried).toHaveLength(KEEP_TRIED);
    expect(JSON.stringify(state).length).toBeLessThan(20_000);
  });
});

describe('hints', () => {
  it('cost points, and never all of them', () => {
    const state = newRun();
    for (let i = 0; i < 12; i++) play(state, { act: 'hint', id: 'khuong-tao' });
    expect(state.hints['khuong-tao']).toBe(5);
    play(state, { act: 'hint', id: 'tra-gung' });
    play(state, brew('khuong-tao'), brew('tra-gung'), brew('tra-cuc'));
    expect(total(state)).toBe(2 + 8 + 10);
  });

  it('are given only for what can be made', () => {
    const state = newRun();
    expect(play(state, { act: 'hint', id: 'truong-sinh' })).toEqual([]);
    expect(play(state, { act: 'hint', id: 'nope' })).toEqual([]);
  });
});
