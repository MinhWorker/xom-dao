import { testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import game from '../index.js';
import { allLit, flow } from './circuit.js';
import { turned } from './hex.js';
import { LEVELS, PLACES, readLevel, writeLevel } from './levels.js';
import { CLEAN, type Event, type Input, LIT, NEAT, type State } from './model.js';
import { AHEAD, allBulbs, isOpen, levelAt, newRun, nextHint, step } from './rules.js';

const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  for (const input of inputs) step(state, [input], (e) => events.push(e));
  return events;
};
const none = (text: string) => readLevel(text).cells.map(() => 0);

/** Turns every box of the open level to its answer, by hand. */
function play(state: State) {
  levelAt(state.level).cells.forEach((cell, i) => {
    if (cell.kind !== 'box') return;
    if (cell.gear >= 0 && (cell.goal > 3 || (cell.goal === 3 && i > cell.gear))) return;
    for (let n = 0; n < cell.goal; n++) act(state, { act: 'turn', cell: i });
  });
}

describe('hex', () => {
  it('turns a mask clockwise', () => {
    expect(turned(0b000001, 1)).toBe(0b000010);
    expect(turned(0b100001, 1)).toBe(0b000011);
    expect(turned(0b100101, 6)).toBe(0b100101);
  });
});

describe('flow', () => {
  it('goes through wires that meet, to houses of its line', () => {
    const text = '1;S 0,0 0 1;B 1,0 9 0;H 2,0 0 8';
    const now = flow(readLevel(text), none(text));
    expect(now.live[2]?.[0]).toEqual({ line: 0, far: 2 });
    expect(allLit(readLevel(text), now)).toBe(true);
    expect(allLit(readLevel(text), flow(readLevel(text), [0, 1, 0]))).toBe(false);
    expect(flow(readLevel(text.replace('H 2,0 0', 'H 2,0 1')), none(text)).lit[2]).toBe(false);
  });

  it('is thrown by a live end in a puddle, but not by a dead one', () => {
    const wet = '1;S 0,0 0 1;B 1,0 9 0;P 2,0';
    const now = flow(readLevel(wet), none(wet));
    expect(now.faults).toEqual([{ cell: 1, side: 0 }]);
    expect(now.live[0]?.[0]).toBeNull();
    expect(now.dead[1]).toBe(true);
    expect(flow(readLevel(wet), [0, 1, 0]).faults).toEqual([]);
  });

  it('is thrown on both lines when they touch, and leaves others alone', () => {
    const text = '1;S 0,0 0 1;B 1,0 9 0;S 2,0 1 8;S 5,0 0 1;H 6,0 0 8';
    const now = flow(readLevel(text), none(text));
    expect(now.faults).toHaveLength(1);
    expect(now.dead).toEqual([true, true, true, false, false]);
    expect(now.lit[4]).toBe(true);
  });

  it('keeps two crossing wires apart', () => {
    const text = '1;S 0,0 0 1;B 1,0 9+18 0;H 2,0 0 8;S 1,-1 1 2;H 1,1 1 16';
    expect(allLit(readLevel(text), flow(readLevel(text), none(text)))).toBe(true);
  });
});

describe('levels', () => {
  it('fill the neighbourhoods', () => {
    expect(LEVELS).toHaveLength(PLACES.reduce((n, place) => n + place.levels, 0));
    expect(new Set(LEVELS.map(writeLevel)).size).toBe(LEVELS.length);
  });

  it.each(LEVELS.map((level, i) => [i + 1, level] as const))(
    'level %i starts dark and its answer lights it within par',
    (n, level) => {
      const start = flow(
        level,
        level.cells.map(() => 0),
      );
      expect(start.faults).toEqual([]);
      expect(allLit(level, start)).toBe(false);
      level.cells.forEach((cell, i) => {
        if (cell.kind !== 'box') return;
        if (cell.bolted) expect(cell.goal).toBe(0);
        const mate = level.cells[cell.gear];
        if (cell.gear >= 0) {
          expect(mate).toMatchObject({ kind: 'box', gear: i, goal: (6 - cell.goal) % 6 });
        }
      });
      const state = newRun();
      state.bulbs.fill(LIT);
      act(state, { act: 'open', level: n - 1 });
      play(state);
      expect(state.solved).toBe(true);
      expect((state.bulbs[n - 1] ?? 0) & NEAT).toBe(NEAT);
    },
  );
});

describe('a run', () => {
  it('earns bulbs, keeps them and opens more levels', () => {
    const state = newRun();
    expect(isOpen(state, AHEAD)).toBe(false);
    expect(act(state, { act: 'open', level: AHEAD })).toEqual([]);
    play(state);
    expect(state.bulbs[0]).toBe(LIT | CLEAN | NEAT);
    expect(allBulbs(state)).toBe(3);
    expect(isOpen(state, AHEAD)).toBe(true);
    const moves = state.moves;
    act(state, { act: 'turn', cell: 1 });
    expect(state.moves).toBe(moves);
    act(state, { act: 'reset' });
    expect(state).toMatchObject({ moves: 0, solved: false });
    expect(allBulbs(state)).toBe(3);
  });

  it('is solved by hints alone, for one bulb', () => {
    const state = newRun();
    state.bulbs.fill(LIT);
    for (const level of [5, 30, 47]) {
      state.bulbs[level] = 0;
      act(state, { act: 'open', level });
      for (let n = 0; n < 60 && !state.solved; n++) {
        expect(nextHint(state)).not.toBeNull();
        act(state, { act: 'hint' });
      }
      expect(state.solved).toBe(true);
      expect(state.bulbs[level]).toBe(LIT);
      expect(state.moves).toBe(0);
    }
  });

  it('refuses a bolted box and turns a geared pair both ways', () => {
    const state = newRun();
    state.bulbs.fill(LIT);
    const level = LEVELS.findIndex(
      ({ cells }) =>
        cells.some((c) => c.kind === 'box' && c.bolted) &&
        cells.some((c) => c.kind === 'box' && c.gear >= 0),
    );
    act(state, { act: 'open', level });
    const { cells } = levelAt(level);
    const bolted = cells.findIndex((c) => c.kind === 'box' && c.bolted);
    expect(act(state, { act: 'turn', cell: bolted })).toEqual([{ kind: 'bolted', cell: bolted }]);
    expect(state.moves).toBe(0);
    const geared = cells.findIndex((c) => c.kind === 'box' && c.gear >= 0);
    act(state, { act: 'turn', cell: geared });
    const mate = (cells[geared] as { gear: number }).gear;
    expect(state.turns[geared]).toBe(1);
    expect(state.turns[mate]).toBe(5);
    expect(state.moves).toBe(1);
  });

  it('is played on the server', () => {
    const host = testGame(game.game, ['a']);
    const cell = levelAt(0).cells.findIndex((c) => c.kind === 'box' && !c.bolted);
    host.send('a', 'play', { from: 0, to: 5, inputs: [[2, { act: 'turn', cell }]] });
    expect(host.view('a')).toMatchObject({ tick: 5, state: { moves: 1 } });
  });
});
