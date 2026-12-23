import { describe, expect, it } from 'vitest';
import { count, fits, readLevel, solved } from './level.js';
import { ALL, type Event, HOUSES, type Input, OPEN, type State } from './model.js';
import { isOpen, levelAt, newRun, nextOf, step, total } from './rules.js';
import { cellsOf, SHAPE_IDS, turnsOf } from './shapes.js';
import { TileGame } from './TileGame.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};

/** Lays the solution of the level on the floor. */
const finish = (state: State) =>
  play(
    state,
    ...levelAt(state.level).pieces.map(
      ({ home }, piece): Input => ({ act: 'put', piece, spot: home }),
    ),
  );

describe('shapes', () => {
  it('come back to themselves after four turns and keep their cells', () => {
    for (const id of SHAPE_IDS) {
      expect(cellsOf(id, 4)).toEqual(cellsOf(id, 0));
      for (const turn of [0, 1, 2, 3]) expect(cellsOf(id, turn)).toHaveLength(Number(id[1]));
    }
    expect(turnsOf('O4')).toEqual([0]);
    expect(turnsOf('I3')).toEqual([0, 1]);
    expect(turnsOf('L4')).toEqual([0, 1, 2, 3]);
  });
});

describe('levels', () => {
  it('are twelve to a house', () => {
    for (const [house] of HOUSES.entries())
      expect(ALL.filter((l) => l.house === house)).toHaveLength(12);
  });

  it.each(ALL.map((l, i) => [i, l] as const))('level %i can be laid as it says', (i) => {
    const level = levelAt(i);
    const homes = level.pieces.map((p) => p.home);
    homes.forEach((home, piece) => {
      expect(fits(level, homes, piece, home)).toBe(true);
    });
    expect(solved(level, homes)).toBe(true);
  });

  it('counts tiles already laid and leaves out smudged numbers', () => {
    const level = readLevel({ board: ['..b', '#..'], pieces: ['I2 a 1 0 0 0'], smudged: ['c0a'] });
    expect(level.columns).toEqual([
      [null, 1, 0],
      [0, 0, 1],
    ]);
    expect(level.rows).toEqual([
      [2, 0],
      [1, 0],
    ]);
    expect(count(level, [null]).rows).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });
});

describe('a run', () => {
  it('finishes a level with three flowers and opens the next', () => {
    const state = newRun();
    expect(finish(state).at(-1)).toEqual({ kind: 'done', level: 0, stars: 3, before: 0 });
    expect(state.done).toBe(true);
    expect(nextOf(state.stars, 0)).toBe(1);
    expect(play(state, { act: 'lift', piece: 0 })).toEqual([]);
    expect(new TileGame().score(state)).toBe(3);
  });

  it('refuses holes, other pieces and what is off the floor', () => {
    const state = newRun();
    const at = ALL.findIndex((l) => l.written.board.join('').includes('#'));
    state.stars.fill(3);
    play(state, { act: 'open', level: at });
    const { width, height } = levelAt(at);
    expect(play(state, { act: 'put', piece: 0, spot: [width, height, 0] })).toEqual([]);
    let laid = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        laid += play(state, { act: 'put', piece: 0, spot: [x, y, 0] }).length;
    expect(laid).toBeGreaterThan(0);
    expect(laid).toBeLessThan(width * height);
    expect(play(state, { act: 'put', piece: 9, spot: [0, 0, 0] })).toEqual([]);
  });

  it('opens only a few levels ahead', () => {
    const state = newRun();
    expect(ALL.filter((_, i) => isOpen(state.stars, i))).toHaveLength(OPEN);
    expect(play(state, { act: 'open', level: OPEN })).toEqual([]);
    state.stars[1] = 3;
    expect(isOpen(state.stars, OPEN)).toBe(true);
  });

  it('lays a piece for a flower, clears what is in its way and keeps it there', () => {
    const state = newRun();
    state.stars[0] = 3;
    play(state, { act: 'open', level: 1 });
    const { home } = levelAt(1).pieces[0] as { home: [number, number, number] };
    const events = play(state, { act: 'hint' });
    expect(events[0]).toMatchObject({ kind: 'hint', lifted: [] });
    expect(state.spots[0]).toEqual(home);
    expect(play(state, { act: 'lift', piece: 0 })).toEqual([]);
    play(state, { act: 'clear' });
    expect(state.spots[0]).toEqual(home);
    finish(state);
    expect(state.stars[1]).toBe(2);
    play(state, { act: 'open', level: 1 });
    finish(state);
    expect(state.stars[1]).toBe(3);
    expect(total(state.stars)).toBe(6);
  });

  it('can always be finished with hints alone, for one flower at least', () => {
    const state = newRun();
    for (let level = 0; level < ALL.length; level++) {
      play(state, { act: 'open', level });
      for (let i = 0; i < 10 && !state.done; i++) play(state, { act: 'hint' });
      expect(state.stars[level]).toBeGreaterThan(0);
    }
    expect(nextOf(state.stars, 0)).toBe(-1);
  });

  it('gives a save from before a level was added the new one unsolved', () => {
    const state = newRun();
    state.stars = [3, 2];
    new TileGame().resume(state);
    expect(state.stars).toHaveLength(ALL.length);
    expect(total(state.stars)).toBe(5);
  });
});
