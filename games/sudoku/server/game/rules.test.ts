import { testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import server from '../index.js';
import { bit, CELLS, clashes, UNITS } from './board.js';
import { reason, solve, TIER } from './logic.js';
import { ALL, DRAFTS, type Event, GRADES, type Input } from './model.js';
import { gridOf, levelAt, newRun, nextOf, step, total } from './rules.js';

const HARDEST = [TIER.box, TIER.cell, TIER.locked, TIER.triple, TIER.fish];

/** A run and a way to play on it that returns what happened. */
function played() {
  const state = newRun();
  const act = (...inputs: Input[]) => {
    const events: Event[] = [];
    step(state, inputs, (event) => events.push(event));
    return events;
  };
  return { state, act };
}

/** The empty cells of a level with their digits. */
const answers = (level: number) =>
  levelAt(level).answer.flatMap((digit, cell) =>
    levelAt(level).given[cell] ? [] : [{ cell, digit }],
  );

describe('levels', () => {
  it('are all solved by reasoning no harder than their grade', () => {
    expect(new Set(ALL.map((l) => l.written)).size).toBe(ALL.length);
    ALL.forEach(({ grade, written }, i) => {
      expect(written).toMatch(/^[1-9.]{81}$/);
      const { given, answer } = levelAt(i);
      const solved = solve(given, HARDEST[grade]);
      expect(solved, `level ${i}`).not.toBeNull();
      if (grade) expect(solved?.tier).toBeGreaterThan(HARDEST[grade - 1] ?? 0);
      expect(clashes(answer).size).toBe(0);
      for (const unit of UNITS) expect(new Set(unit.map((c) => answer[c])).size).toBe(9);
    });
  });
});

describe('reason', () => {
  it('only names digits of the answer, from any point of the way', () => {
    for (const level of [0, 40, 75, 110, 149]) {
      const { given, answer } = levelAt(level);
      const grid = [...given];
      for (let found = reason(grid); found; found = reason(grid)) {
        expect(found.digit).toBe(answer[found.cell]);
        if (found.unit !== null) expect(UNITS[found.unit]).toContain(found.cell);
        grid[found.cell] = found.digit;
      }
      expect(grid).toEqual(answer);
    }
  });
});

describe('play', () => {
  it('writes, takes back and rubs out, but never on a given', () => {
    const { state, act } = played();
    const given = levelAt(0).given.findIndex(Boolean);
    expect(act({ act: 'write', cell: given, digit: 1 })).toEqual([]);
    const [{ cell, digit } = { cell: 0, digit: 0 }] = answers(0);
    act({ act: 'write', cell, digit });
    expect(state.marks[cell]).toBe(digit);
    act({ act: 'write', cell, digit });
    expect(state.marks[cell]).toBe(0);
    act({ act: 'undo' });
    expect(state.marks[cell]).toBe(digit);
    act({ act: 'erase', cell });
    expect(state.marks[cell]).toBe(0);
  });

  it('pencils in what fits, and a digit rubs itself out around it', () => {
    const { state, act } = played();
    act({ act: 'pencil' });
    const [{ cell, digit } = { cell: 0, digit: 0 }] = answers(0);
    for (const it of answers(0)) expect((state.notes[it.cell] ?? 0) & bit(it.digit)).toBeTruthy();
    const pencilled = [...state.notes];
    act({ act: 'write', cell, digit });
    for (const unit of UNITS.filter((u) => u.includes(cell)))
      for (const c of unit) expect((state.notes[c] ?? 0) & bit(digit)).toBe(0);
    act({ act: 'undo' });
    expect(state.notes).toEqual(pencilled);
  });

  it('gives three stars for a level done alone, and goes on to the next', () => {
    const { state, act } = played();
    const events = answers(0).flatMap(({ cell, digit }) => act({ act: 'write', cell, digit }));
    expect(events.at(-1)).toEqual({ kind: 'done', stars: 3, before: 0, best: 0 });
    expect(state.done).toBe(true);
    expect(state.best[0]).toBeGreaterThan(0);
    expect(total(state.stars)).toBe(3);
    expect(nextOf(state.stars, 0)).toBe(1);
    expect(act({ act: 'write', cell: answers(0)[0]?.cell ?? 0, digit: 1 })).toEqual([]);
  });

  it('is not done while a digit is wrong', () => {
    const { state, act } = played();
    const [first = { cell: 0, digit: 1 }, ...rest] = answers(0);
    for (const it of rest) act({ act: 'write', ...it });
    act({ act: 'write', cell: first.cell, digit: (first.digit % 9) + 1 });
    expect(state.done).toBe(false);
    expect(clashes(gridOf(state)).size).toBeGreaterThan(0);
  });

  it('finds a wrong digit first with a hint, and always keeps one star', () => {
    const { state, act } = played();
    const [{ cell, digit } = { cell: 0, digit: 1 }] = answers(0);
    const wrong = (digit % 9) + 1;
    act({ act: 'write', cell, digit: wrong });
    expect(act({ act: 'hint' })).toEqual([{ kind: 'wrong', cell, digit: wrong }]);
    while (!state.done) act({ act: 'hint' });
    expect(state.stars[0]).toBe(1);
  });

  it('keeps what was written on levels left unfinished', () => {
    const { state, act } = played();
    const [{ cell, digit } = { cell: 0, digit: 1 }] = answers(0);
    act({ act: 'write', cell, digit });
    const { ticks } = state;
    for (let level = 1; level < DRAFTS; level++) {
      act({ act: 'open', level });
      act({ act: 'pencil' });
    }
    act({ act: 'open', level: 0 });
    expect(state.marks[cell]).toBe(digit);
    expect(state.ticks).toBe(ticks + 1);
    expect(state.drafts).toHaveLength(DRAFTS - 1);
    expect(JSON.stringify(state).length).toBeLessThan(20_000);
    act({ act: 'restart' });
    expect(state.marks).toEqual(Array(CELLS).fill(0));
  });

  it('is worth more in a harder grade', () => {
    const last = GRADES.at(-1)?.worth ?? 0;
    expect(total(ALL.map((_, i) => (i === ALL.length - 1 ? 1 : 0)))).toBe(last);
  });
});

describe('the server', () => {
  it('replays a level and keeps its score', () => {
    const host = testGame(server.game, ['a']);
    const inputs = answers(0).map(({ cell, digit }, i) => [i, { act: 'write', cell, digit }]);
    host.send('a', 'play', { from: 0, to: 90, inputs });
    host.send('a', 'quit');
    expect(host.result?.seats[0]?.score).toBe(3);
  });
});
