import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { botMove } from './bot.js';
import { CELLS, type Edge, SLOTS, type State, TURN_LIMIT } from './model.js';
import { RaoLangGame } from './RaoLangGame.js';
import {
  distances,
  fenceFault,
  legalSteps,
  slotAt,
  startOf,
  stepsFrom,
  stepsLeft,
  wallsOf,
} from './rules.js';

/** A plot's index from its row and column, row 0 at the top. */
const at = (row: number, col: number) => row * 9 + col;
const IDS = ['a', 'b', 'c', 'd'];

function match(seats = 2, bots: string[] = [], level: 'easy' | 'normal' | 'hard' = 'normal') {
  return testGame(new RaoLangGame(), IDS.slice(0, seats), {
    options: optionsSchema(manifest).parse({ level }),
    bots,
  });
}

/** Puts the animals on these plots. */
function place(game: ReturnType<typeof match>, cells: number[]) {
  const state = game.state as State;
  state.runners = state.runners.map((r, i) => ({ ...r, cell: cells[i] ?? r.cell }));
  return game;
}

describe('rules', () => {
  it('starts everyone eight steps from their pen', () => {
    for (const seats of [2, 3, 4]) {
      const state = match(seats).state as State;
      expect(stepsLeft(state)).toEqual(Array(seats).fill(8));
      expect(state.runners.map((r) => r.fences)).toEqual(Array(seats).fill([10, 7, 5][seats - 2]));
    }
  });

  it('steps to the four sides, and not through a fence', () => {
    const from = at(4, 4);
    expect(stepsFrom(wallsOf([]), from, []).sort()).toEqual(
      [at(3, 4), at(4, 3), at(4, 5), at(5, 4)].sort(),
    );
    const walls = wallsOf([{ slot: slotAt(3, 4, false) }, { slot: slotAt(3, 3, true) }]);
    expect(stepsFrom(walls, from, []).sort()).toEqual([at(4, 5), at(5, 4)].sort());
  });

  it('jumps over a neighbour, or goes beside it when the way behind is shut', () => {
    const from = at(4, 4);
    const other = at(3, 4);
    expect(stepsFrom(wallsOf([]), from, [other])).toContain(at(2, 4));
    expect(stepsFrom(wallsOf([]), from, [other])).not.toContain(at(3, 3));
    const shut = stepsFrom(wallsOf([{ slot: slotAt(2, 4, false) }]), from, [other]);
    expect(shut).toEqual(expect.arrayContaining([at(3, 3), at(3, 5)]));
    expect(shut).not.toContain(at(2, 4));
    // A third animal behind shuts the way too, and at the yard's edge there is nothing behind.
    expect(stepsFrom(wallsOf([]), from, [other, at(2, 4)])).toContain(at(3, 3));
    expect(stepsFrom(wallsOf([]), at(1, 4), [at(0, 4)])).toContain(at(0, 3));
  });

  it('keeps fences from overlapping and crossing', () => {
    const state = match().state as State;
    const yard = { ...state, fences: [{ slot: slotAt(3, 3, false), by: 0 }] };
    expect(fenceFault(yard, 0, slotAt(3, 3, false))).toBe('no-room');
    expect(fenceFault(yard, 0, slotAt(3, 3, true))).toBe('no-room');
    expect(fenceFault(yard, 0, slotAt(3, 4, false))).toBe('no-room');
    expect(fenceFault(yard, 0, slotAt(3, 2, false))).toBe('no-room');
    expect(fenceFault(yard, 0, slotAt(3, 5, false))).toBeNull();
    expect(fenceFault(yard, 0, slotAt(2, 3, true))).toBeNull();
    // The end of one row of joints is not next to the start of the next row.
    const end = { ...state, fences: [{ slot: slotAt(3, 7, false), by: 0 }] };
    expect(fenceFault(end, 0, slotAt(4, 0, false))).toBeNull();
  });

  it('refuses a fence that shuts someone in', () => {
    const state = match().state as State;
    const fences = [slotAt(7, 3, true), slotAt(7, 4, true)].map((slot) => ({ slot, by: 1 }));
    // The bottom animal stands in a lane of one plot by two: the lid would close it.
    expect(fenceFault({ ...state, fences }, 1, slotAt(6, 4, false))).toBe('shuts-in');
    expect(fenceFault({ ...state, fences }, 1, slotAt(5, 4, false))).toBeNull();
  });

  it('measures the way round fences', () => {
    const fences = [0, 2, 4, 6].map((col) => ({ slot: slotAt(4, col, false) }));
    const map = distances(wallsOf(fences), 0);
    expect(map[at(8, 8)]).toBe(8);
    expect(map[at(8, 0)]).toBe(16);
  });
});

describe('a Match', () => {
  it('goes round in turns and refuses what is not allowed', () => {
    const game = match(3);
    expect(game.error('b', 'step', { to: at(4, 1) })).toBe('Chưa tới lượt bạn');
    expect(game.error('a', 'step', { to: at(6, 4) })).toBe('Không đi tới ô đó được');
    game.send('a', 'step', { to: at(7, 4) });
    game.send('b', 'fence', { slot: slotAt(6, 4, false) });
    expect((game.state as State).runners[1]?.fences).toBe(6);
    expect(game.error('c', 'fence', { slot: slotAt(6, 4, true) })).toBe('Vướng rào khác');
    game.send('c', 'step', { to: at(1, 4) });
    expect((game.state as State).turn).toBe(0);
    expect(game.error('a', 'step', { to: at(6, 4) })).toBe('Không đi tới ô đó được');
  });

  it('is won in the pen, the others placed by the steps they had left', () => {
    const game = place(match(4), [at(1, 0), at(4, 5), at(3, 3), at(6, 1)]);
    game.send('a', 'step', { to: at(0, 0) });
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 3, 4, 2]);
    const state = game.state as State;
    expect(state).toMatchObject({ phase: 'over', ending: 'home', winner: 'a' });
    expect(state.wins.a).toBe(1);
  });

  it('lets whoever came last go first in the next Match', () => {
    const game = place(match(3), [at(1, 0), at(4, 5), at(3, 3)]);
    game.send('a', 'step', { to: at(0, 0) });
    game.newMatch();
    expect((game.state as State).turn).toBe(2);
    expect((game.state as State).wins).toEqual({ a: 1, b: 0, c: 0 });
  });

  it('goes on without a leaver, and the last one here wins', () => {
    const game = match(3);
    game.leave('a');
    const state = game.state as State;
    expect(state.turn).toBe(1);
    expect(legalSteps(state, 0)).toEqual([]);
    expect(game.result).toBeNull();
    game.leave('c');
    expect((game.state as State).winner).toBe('b');
    expect(game.result?.seats.find((s) => s.player === 'b')?.place).toBe(1);
  });

  it('ends after too many turns, by the steps left', () => {
    const game = place(match(), [at(8, 4), at(2, 4)]);
    (game.state as State).plies = TURN_LIMIT * 2 - 1;
    game.send('a', 'step', { to: at(8, 3) });
    expect(game.state).toMatchObject({ phase: 'over', ending: 'limit', winner: 'b' });
  });

  it('skips whoever can do nothing', () => {
    // The left animal is in the corner with no fence in hand, the other two one behind the other.
    const game = place(match(3), [at(1, 0), at(0, 0), at(2, 0)]);
    const state = game.state as State;
    (state.runners[1] as State['runners'][number]).fences = 0;
    expect(legalSteps(state, 1)).not.toEqual([]);
    game.send('a', 'fence', { slot: slotAt(0, 0, true) });
    expect(legalSteps(game.state as State, 1)).toEqual([]);
    expect((game.state as State).turn).toBe(2);
  });
});

describe('the computer', () => {
  it('walks into its pen when it can', () => {
    const state = place(match(), [at(1, 7), at(5, 4)]).state as State;
    expect(botMove(state, seededRng(1), 'easy')).toEqual({ to: at(0, 7) });
  });

  it('builds when the other one is about to get home first', () => {
    const state = place(match(), [at(6, 4), at(7, 2)]).state as State;
    expect(botMove(state, seededRng(1), 'normal')).toHaveProperty('slot');
  });

  it.each([2, 3, 4])('plays Matches of %i to the end within the rules', (seats) => {
    const ids = IDS.slice(0, seats);
    const game = match(seats, ids, 'normal');
    while (!game.result) {
      const state = game.state as State;
      const id = state.runners[state.turn]?.id as string;
      const move = game.bot(id);
      if (!move) throw new Error('no move');
      game.send(id, move.event, move.payload as object);
    }
    const state = game.state as State;
    expect(state.ending).toBe('home');
    expect(state.fences.every((f) => f.slot < SLOTS)).toBe(true);
    expect(state.runners.every((r) => r.cell < CELLS)).toBe(true);
  });

  it('gives edges to every seat', () => {
    expect(startOf(0)).toBe(at(8, 4));
    expect(startOf(1)).toBe(at(4, 0));
  });
});
