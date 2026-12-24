import { describe, expect, it } from 'vitest';
import { drift, type Flow, lanesOf } from './current.js';
import { LEVELS, levelAt, MARKETS } from './levels.js';
import {
  ANIMALS,
  type Event,
  type Input,
  MARK,
  OPEN,
  POLE,
  type State,
  WATER,
  WEED,
} from './model.js';
import { PairGame } from './PairGame.js';
import { pathOf } from './path.js';
import { deal, isOpen, newRun, nextOf, pairsOf, step } from './rules.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};

/** Pairs whatever can leave until the level is over. */
const finish = (state: State) => {
  const events: Event[] = [];
  while (state.phase === 'play') {
    const [pair] = pairsOf(state, 1);
    if (!pair) throw new Error(`level ${state.level} is stuck:\n${state.cells}`);
    events.push(...play(state, { act: 'pair', a: pair[0], b: pair[1] }));
  }
  return events;
};

/** A board drawn with letters: the same letter is the same animal, a capital wears a hat. */
function board(state: State, rows: string[]) {
  const level = levelAt(state.level);
  state.cells = Array.from({ length: level.w * level.h }, () => WATER);
  state.kinds = [];
  state.hats = [];
  state.marks = [];
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      const at = y * level.w + x;
      if (c === '#') state.cells[at] = POLE;
      else if (c === '~') state.cells[at] = WEED;
      else if (c !== '.') {
        state.cells[at] = state.kinds.length;
        state.kinds.push(c.toLowerCase().charCodeAt(0) - 97);
        state.hats.push(c === c.toLowerCase() ? 0 : 1);
        state.marks.push(MARK.none);
      }
    });
  });
}

describe('a rope', () => {
  const from = (rows: string[]) => {
    const w = (rows[0] as string).length;
    const map = rows.join('');
    const cells = [...map].map((c, i) => (c === '.' ? WATER : i));
    return pathOf({ w, h: rows.length, cells }, map.indexOf('a'), map.lastIndexOf('a'));
  };

  it('goes straight, around one corner and around two', () => {
    expect(from(['aa'])).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(from(['a.', 'xa'])).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
    ]);
    expect(from(['ax.', '.xa', '...'])).toHaveLength(4);
  });

  it('goes around the outside of the board', () => {
    expect(from(['axa'])).toEqual([
      [0, 0],
      [0, -1],
      [2, -1],
      [2, 0],
    ]);
  });

  it('never turns three times', () => {
    expect(from(['xxxx', 'xaxx', 'xxax', 'xxxx'])).toBeNull();
    expect(from(['ax.', '.x.', '.xx', '..a'])).not.toBeNull();
    expect(from(['xxxxx', 'xa.xx', 'xx.xx', 'xx..x', 'xxxax', 'xxxxx'])).toBeNull();
  });
});

describe('the current', () => {
  const FLOWS: Flow[] = [
    'left',
    'right',
    'up',
    'down',
    'zigzag',
    'weave',
    'apart',
    'together',
    'split',
    'gather',
    'whirl',
  ];

  it.each(FLOWS)('%s has every cell in one lane, next to the one before', (flow) => {
    for (const [w, h] of [
      [6, 4],
      [12, 7],
      [14, 8],
      [5, 5],
    ] as const) {
      const lanes = lanesOf(flow, w, h);
      expect(lanes.flat().sort((a, b) => a - b)).toEqual(
        Array.from({ length: w * h }, (_, i) => i),
      );
      for (const lane of lanes)
        for (let i = 1; i < lane.length; i++) {
          const [a, b] = [lane[i - 1] as number, lane[i] as number];
          expect(
            Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w)),
          ).toBe(1);
        }
    }
  });

  it('carries tiles until a pole or weeds stop them', () => {
    const cells = [WATER, 1, POLE, WATER, 2, 3, WEED, WATER, 4];
    drift(cells, 'left', 9, 1);
    expect(cells).toEqual([1, WATER, POLE, 2, 3, WATER, WEED, 4, WATER]);
  });
});

describe('levels', () => {
  it('are eight to a market and use animals there are', () => {
    for (const [market] of MARKETS.entries())
      expect(LEVELS.filter((l) => l.market === market)).toHaveLength(8);
    for (const level of LEVELS) {
      expect(level.kinds).toBeLessThanOrEqual(ANIMALS);
      expect(level.flows.length === 1 || level.every > 0).toBe(true);
    }
  });

  it.each(LEVELS.map((_, i) => i))('level %i always has a pair until it is empty', (i) => {
    for (let seed = 1; seed <= 6; seed++) {
      const state = newRun(seed);
      deal(state, i);
      for (const kind of new Set(state.kinds))
        expect(state.kinds.filter((k) => k === kind).length % 2).toBe(0);
      expect(finish(state).at(-1)).toMatchObject({ kind: 'won', stars: 3 });
      expect(state.cells.filter((c) => c >= 0)).toEqual([]);
    }
  });
});

describe('a run', () => {
  it('refuses two animals, one tile twice, and hats', () => {
    const state = newRun(1);
    board(state, ['abAa..']);
    expect(play(state, { act: 'pair', a: 0, b: 1 })).toEqual([]);
    expect(play(state, { act: 'pair', a: 0, b: 0 })).toEqual([]);
    expect(play(state, { act: 'pair', a: 0, b: 2 })).toEqual([]);
    expect(play(state, { act: 'pair', a: 0, b: 5 })).toEqual([]);
    expect(play(state, { act: 'pair', a: 0, b: 3 })[0]).toMatchObject({ kind: 'pair', a: 0, b: 3 });
  });

  it('frees what lies beside a pair', () => {
    const state = newRun(1);
    board(state, ['aaBb', '~...']);
    const events = play(state, { act: 'pair', a: 0, b: 1 });
    expect(events.slice(1)).toEqual([
      { kind: 'weeds', cells: [6] },
      { kind: 'hats', tiles: [2] },
    ]);
    expect(state.cells[6]).toBe(WATER);
  });

  it('gives more for pairs in a row, until the time for the next is up', () => {
    const state = newRun(1);
    state.lead = 0;
    board(state, ['aabbcc', 'dd....']);
    const coins = (a: number) => play(state, { act: 'pair', a, b: a + 1 })[0];
    expect(coins(0)).toMatchObject({ coins: 10, combo: 1 });
    expect(coins(2)).toMatchObject({ coins: 12, combo: 2 });
    for (let i = 0; i < 300; i++) step(state, [], () => {});
    expect(state.combo).toBe(0);
    expect(coins(4)).toMatchObject({ coins: 10, combo: 1 });
  });

  it('calls the whole herd with a horn, hats and all', () => {
    const state = newRun(1);
    board(state, ['aabbcc', '......', 'cAa..b', 'c.....']);
    state.marks[1] = MARK.horn;
    const [called] = play(state, { act: 'pair', a: 0, b: 1 });
    expect(called).toMatchObject({ kind: 'pair', herd: [7, 8], coins: 20 });
    expect(state.kinds.filter((_, tile) => state.cells.includes(tile))).not.toContain(0);
  });

  it('puts horns on tiles when five pairs leave in a row', () => {
    const state = newRun(5);
    deal(state, 7);
    expect(finish(state).filter((e) => e.kind === 'horn').length).toBeGreaterThan(0);
  });

  it('mixes the animals when none can leave', () => {
    const state = newRun(1);
    board(state, ['cc.ab.', '...ba.']);
    expect(pairsOf(state)).toHaveLength(1);
    const events = play(state, { act: 'pair', a: 0, b: 1 });
    expect(events.at(-1)).toEqual({ kind: 'mix', auto: true });
    expect(pairsOf(state).length).toBeGreaterThan(0);
  });

  it('shows three hints and mixes twice', () => {
    const state = newRun(3);
    expect(play(state, { act: 'hint' })).toHaveLength(1);
    expect(play(state, { act: 'hint' })).toEqual([]);
    const [a, b] = state.tip as [number, number];
    play(state, { act: 'pair', a, b });
    expect(state.tip).toBeNull();
    expect(state.hints).toBe(2);
    expect(play(state, { act: 'mix' })).toEqual([{ kind: 'mix', auto: false }]);
    play(state, { act: 'mix' });
    expect(play(state, { act: 'mix' })).toEqual([]);
  });

  it('closes the market when the time is up and lets the level be tried again', () => {
    const state = newRun(3);
    const events: Event[] = [];
    for (let i = 0; i < 60 * 200 && state.phase === 'play'; i++)
      step(state, [], (e) => events.push(e));
    expect(events).toEqual([{ kind: 'lost' }]);
    expect(state.stars[0]).toBe(0);
    expect(play(state, { act: 'hint' })).toEqual([]);
    expect(play(state, { act: 'open', level: 0 })).toEqual([{ kind: 'open' }]);
    expect(state.phase).toBe('play');
  });

  it('keeps the best of each level and opens the next ones', () => {
    const state = newRun(2);
    const game = new PairGame();
    const won = finish(state).at(-1);
    expect(won).toMatchObject({ kind: 'won', best: true, coins: state.coins[0] });
    expect(game.score(state)).toBe(state.coins[0]);
    expect(nextOf(state.stars, 0)).toBe(1);
    expect(isOpen(state.stars, OPEN)).toBe(true);
    expect(isOpen(state.stars, OPEN + 1)).toBe(false);
    expect(play(state, { act: 'open', level: OPEN + 1 })).toEqual([]);
    const before = game.score(state);
    play(state, { act: 'open', level: 0 });
    state.left = 40;
    finish(state);
    expect(game.score(state)).toBe(before);
    expect(state.stars[0]).toBe(3);
  });
});
