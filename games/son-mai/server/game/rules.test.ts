import { describe, expect, it } from 'vitest';
import { LacquerGame } from './LacquerGame.js';
import { type Dir, type Event, type Input, MAX_UNDOS, type State } from './model.js';
import { newRun, step, stuck, swipe } from './rules.js';

const row = (...tiles: number[]) => [...tiles, ...new Array(12).fill(0)];
const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (event) => events.push(event));
  return events;
};
const go = (dir: Dir): Input => ({ act: 'swipe', dir });
const count = (board: number[]) => board.filter(Boolean).length;
/** No swipe moves anything on it. */
const FULL = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1];
/** One swipe left or right away from being full, whatever tile comes. */
const NEARLY = [3, 4, 5, 6, 7, 3, 4, 5, 3, 4, 5, 6, 8, 9, 7, 0];

describe('swipe', () => {
  it('merges a pair once, starting from the edge swiped to', () => {
    expect(swipe(row(1, 1, 1, 0), 'L').board).toEqual(row(2, 1, 0, 0));
    expect(swipe(row(1, 1, 1, 0), 'R').board).toEqual(row(0, 0, 1, 2));
    expect(swipe(row(1, 1, 1, 1), 'L').board).toEqual(row(2, 2, 0, 0));
    expect(swipe(row(1, 1, 2, 0), 'L').board).toEqual(row(2, 2, 0, 0));
  });

  it('counts the tiles made', () => {
    expect(swipe(row(3, 3, 5, 5), 'L').gained).toBe(16 + 64);
  });

  it('goes up and down too', () => {
    const board = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0];
    expect(swipe(board, 'U').board.filter((_, i) => i % 4 === 0)).toEqual([2, 3, 0, 0]);
    expect(swipe(board, 'D').board.filter((_, i) => i % 4 === 0)).toEqual([0, 0, 2, 3]);
  });

  it('does not merge across another tile', () => {
    expect(swipe(row(1, 2, 1, 0), 'L').moved).toBe(false);
  });

  it('tells where every tile went', () => {
    const { slides, merged } = swipe(row(0, 1, 0, 1), 'L');
    expect(slides).toEqual([
      { from: 1, to: 0, tile: 1 },
      { from: 3, to: 0, tile: 1 },
    ]);
    expect(merged).toEqual([0]);
  });
});

describe('a run', () => {
  it('starts with two tiles and gets one more each swipe', () => {
    const state = newRun(5);
    expect(count(state.board)).toBe(2);
    state.board = row(0, 0, 0, 3);
    act(state, go('L'));
    expect(state.board[0]).toBe(3);
    expect(count(state.board)).toBe(2);
  });

  it('gets no tile for a swipe that moves nothing', () => {
    const state = newRun(5);
    state.board = row(3);
    expect(act(state, go('L'))).toEqual([{ kind: 'blocked', dir: 'L' }]);
    expect(state.board).toEqual(row(3));
    expect(state.moves).toBe(0);
  });

  it('brings back board, score and luck with an undo', () => {
    const state = newRun(5);
    state.board = row(2, 2);
    const before = structuredClone(state);
    act(state, go('L'));
    const after = structuredClone(state);
    act(state, { act: 'undo' });
    expect(state).toMatchObject({ board: before.board, score: 0, rng: before.rng, undos: 2 });
    act(state, go('L'));
    expect(state.board).toEqual(after.board);
  });

  it('gives an undo for each new high tile from 256 up, once', () => {
    const state = newRun(5);
    state.board = row(7, 7);
    state.top = 7;
    act(state, go('L'));
    expect(state.undos).toBe(4);
    act(state, { act: 'undo' }, go('L'));
    expect(state.undos).toBe(3);
    state.undos = MAX_UNDOS;
    state.board = row(8, 8);
    act(state, go('L'));
    expect(state.undos).toBe(MAX_UNDOS);
  });

  it('waits for the player when stuck with undos left, and ends without', () => {
    expect(stuck(FULL)).toBe(true);
    const state = newRun(5);
    state.board = [...NEARLY];
    const events = act(state, go('R'));
    expect(events.at(-1)).toEqual({ kind: 'stuck' });
    expect(state.over).toBe(false);
    act(state, { act: 'end' });
    expect(state.over).toBe(true);

    const last = newRun(5);
    last.board = [...NEARLY];
    last.undos = 0;
    last.top = 9;
    act(last, go('R'));
    expect(last.over).toBe(true);
  });

  it('does not end by hand while a swipe is left', () => {
    const state = newRun(5);
    act(state, { act: 'end' });
    expect(state.over).toBe(false);
  });

  it('plays the same from the same seed and stays small', () => {
    const game = new LacquerGame();
    const play = () => {
      const state = game.start(99);
      for (let i = 0; i < 4000 && !game.over(state); i++)
        game.step(state, [go(['L', 'D', 'R', 'U'][i % 4] as Dir)], () => {});
      return state;
    };
    const state = play();
    expect(play()).toEqual(state);
    expect(game.score(state)).toBeGreaterThan(200);
    expect(JSON.stringify(state).length).toBeLessThan(2000);
  });
});
