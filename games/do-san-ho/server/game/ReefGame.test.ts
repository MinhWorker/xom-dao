import { replay } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import { ALL, CLOSED, type Event, HIT, type Input, MARKED, SHOWN, type State } from './model.js';
import { ReefGame } from './ReefGame.js';
import { hintFor, isOpen, isReady, levelAt, newRun, nextOf, step } from './rules.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const urchinsOf = (state: State) =>
  levelAt(state.level).cells.flatMap((c, i) => (c.kind === null ? [i] : []));

/** Follows the hints' own reasoning without asking for any. */
function finish(state: State): Input[] {
  const made: Input[] = [];
  while (!state.done) {
    const hint = hintFor(levelAt(state.level), state.cells);
    if (!hint) throw new Error('nothing to be sure of');
    const input: Input = { act: hint.urchin ? 'mark' : 'dig', cell: hint.cells[0] as number };
    made.push(input);
    play(state, input);
  }
  return made;
}

describe('a reef', () => {
  it('comes alive when all safe cells are open, for three pearls', () => {
    const state = newRun();
    finish(state);
    expect(state.pearls[0]).toBe(3);
    expect(new ReefGame().score(state)).toBe(3);
  });

  it('goes on after a mistake, which costs a pearl', () => {
    const state = newRun();
    const [urchin = 0] = urchinsOf(state);
    expect(play(state, { act: 'dig', cell: urchin })).toEqual([{ kind: 'hit', cells: [urchin] }]);
    expect(state.cells[urchin]).toBe(HIT);
    finish(state);
    expect(state.pearls[0]).toBe(2);
  });

  it('never opens a marked cell, and lets the mark be taken back', () => {
    const state = newRun();
    const cell = state.cells.indexOf(CLOSED);
    play(state, { act: 'mark', cell }, { act: 'dig', cell });
    expect(state.cells[cell]).toBe(MARKED);
    play(state, { act: 'mark', cell });
    expect(state.cells[cell]).toBe(CLOSED);
  });

  it('opens what is left around a number once its urchins are marked', () => {
    const state = newRun();
    state.pearls.fill(3);
    let tried = false;
    for (let n = 0; n < ALL.length && !tried; n++) {
      play(state, { act: 'open', level: n });
      const level = levelAt(n);
      play(state, ...urchinsOf(state).map((cell) => ({ act: 'mark', cell }) as const));
      const cell = level.cells.findIndex((_, i) => isReady(level, state.cells, i));
      if (cell < 0) continue;
      tried = true;
      play(state, { act: 'dig', cell });
      expect((level.scopes[cell] ?? []).every((i) => state.cells[i] !== CLOSED)).toBe(true);
      expect(state.lost).toBe(0);
    }
    expect(tried).toBe(true);
  });

  it('gives a hint that is true, costs a pearl and stays until it is followed', () => {
    const state = newRun();
    expect(play(state, { act: 'hint' })).toEqual([{ kind: 'hint' }]);
    expect(state.lost).toBe(1);
    expect(play(state, { act: 'hint' })).toEqual([]);
    const { cells = [], urchin = false } = state.hint ?? {};
    for (const i of cells) expect(levelAt(0).cells[i]?.kind === null).toBe(urchin);
    play(state, ...cells.map((cell) => ({ act: urchin ? 'mark' : 'dig', cell }) as const));
    expect(state.hint).toBeNull();
  });

  it('has a hint at every point of every level, also with wrong marks', () => {
    for (let n = 0; n < ALL.length; n++) {
      const state = newRun();
      state.pearls.fill(1);
      play(state, { act: 'open', level: n });
      const wrong = levelAt(n).cells.findIndex((c, i) => c.kind && state.cells[i] === CLOSED);
      if (wrong >= 0) play(state, { act: 'mark', cell: wrong });
      while (!state.done) {
        const hint = hintFor(levelAt(n), state.cells);
        if (!hint) throw new Error(`level ${n + 1} has no hint`);
        for (const cell of hint.cells) {
          expect(levelAt(n).cells[cell]?.kind === null).toBe(hint.urchin);
          if (state.cells[cell] === SHOWN) continue;
          if (hint.urchin) play(state, { act: 'mark', cell });
          else {
            if (state.cells[cell] === MARKED) play(state, { act: 'mark', cell });
            play(state, { act: 'dig', cell });
          }
        }
      }
      expect(state.lost).toBe(0);
    }
  });
});

describe('a run', () => {
  it('has three unsolved levels open at a time', () => {
    const { pearls } = newRun();
    expect([0, 1, 2, 3].map((i) => isOpen(pearls, i))).toEqual([true, true, true, false]);
    pearls[1] = 1;
    expect(isOpen(pearls, 3)).toBe(true);
    expect(nextOf(pearls, 1)).toBe(2);
    const state = newRun();
    expect(play(state, { act: 'open', level: 5 })).toEqual([]);
    expect(state.level).toBe(0);
  });

  it('keeps the most pearls a level gave', () => {
    const state = newRun();
    finish(state);
    play(state, { act: 'open', level: 0 }, { act: 'hint' });
    finish(state);
    expect(state.pearls[0]).toBe(3);
    expect(state.cells.filter((c) => c === SHOWN).length).toBeGreaterThan(0);
  });

  it('is the same when the server plays it again', () => {
    const game = new ReefGame();
    const inputs = finish(newRun());
    const run = { seed: 1, tick: 0, state: game.start() };
    replay(game, run, { to: 200, inputs: inputs.map((input, i) => [i * 3, input]) });
    expect(run.state.pearls[0]).toBe(3);
  });
});
