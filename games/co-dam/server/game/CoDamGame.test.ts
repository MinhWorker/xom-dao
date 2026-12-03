import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { botMove } from './bot.js';
import { CoDamGame } from './CoDamGame.js';
import type { Options, State } from './model.js';
import { boardOf, legalMoves, play, START } from './rules.js';

/** A square's index from its row and column, row 0 at the top. */
const at = (row: number, col: number) => row * 8 + col;

function match(options: Partial<Options> = {}, bots: string[] = []) {
  return testGame(new CoDamGame(), ['a', 'b'], {
    options: optionsSchema(manifest).parse(options),
    bots,
  });
}

/** Starts a Match from `board` with Black (a) to move. */
function from(board: string) {
  const game = match();
  (game.state as State).board = board;
  return game;
}

describe('rules', () => {
  it('starts with twelve men a side on the dark squares; Black moves up first', () => {
    expect([...START].filter((c) => c === 'b')).toHaveLength(12);
    expect([...START].filter((c) => c === 'w')).toHaveLength(12);
    const moves = legalMoves(START, 'b');
    expect(moves).toHaveLength(7);
    expect(moves.every((m) => (m.path[1] as number) < (m.path[0] as number))).toBe(true);
  });

  it('capturing is optional, but a capture chain goes on to its end', () => {
    const board = boardOf(
      '........',
      '........',
      '...w....',
      '........',
      '.w......',
      'b.......',
      '........',
      '........',
    );
    const moves = legalMoves(board, 'b');
    const jump = moves.find((m) => m.captures.length);
    expect(jump).toEqual({ path: [at(5, 0), at(3, 2), at(1, 4)], captures: [at(4, 1), at(2, 3)] });
    expect(moves.some((m) => !m.captures.length)).toBe(false);
    const quiet = boardOf(
      '........',
      '........',
      '........',
      '........',
      '.w......',
      'b...b...',
      '........',
      '........',
    );
    expect(legalMoves(quiet, 'b').filter((m) => !m.captures.length)).toHaveLength(2);
  });

  it('men take only forward; a man crowned mid-capture stops', () => {
    const board = boardOf(
      '........',
      '........',
      '...b....',
      '....w...',
      '........',
      '........',
      '........',
      '........',
    );
    expect(legalMoves(board, 'w').filter((m) => m.captures.length)).toHaveLength(0);
    expect(legalMoves(board, 'b').filter((m) => m.captures.length)).toHaveLength(0);
    const crown = boardOf(
      '........',
      '..w.w...',
      '...b....',
      '........',
      '........',
      '........',
      '........',
      '........',
    );
    const [jump] = legalMoves(crown, 'b').filter((m) => m.captures.length);
    expect(jump?.path).toHaveLength(2);
    expect(play(crown, jump as never).crowned).toBe(true);
  });

  it('kings fly and land anywhere past a lone piece, never over two', () => {
    const board = boardOf(
      '.......B',
      '........',
      '.....w..',
      '........',
      '........',
      '........',
      '........',
      '........',
    );
    const jumps = legalMoves(board, 'b').filter((m) => m.captures.length);
    expect(jumps.map((m) => m.path[1])).toEqual([at(3, 4), at(4, 3), at(5, 2), at(6, 1), at(7, 0)]);
    const two = boardOf(
      '.......B',
      '......w.',
      '.....w..',
      '........',
      '........',
      '........',
      '........',
      '........',
    );
    expect(legalMoves(two, 'b').filter((m) => m.captures.length)).toHaveLength(0);
  });
});

describe('co-dam', () => {
  it('a (Black) moves first; moves out of turn or off the rules are refused', () => {
    const game = match();
    expect(game.state).toMatchObject({ players: ['a', 'b'], turn: 'a', phase: 'play' });
    expect(game.error('b', 'move', { path: [at(2, 1), at(3, 0)] })).toBe('Chưa tới lượt bạn');
    expect(game.error('a', 'move', { path: [at(2, 1), at(3, 0)] })).toBe(
      'Đó không phải quân của bạn',
    );
    expect(game.error('a', 'move', { path: [at(5, 0), at(3, 2)] })).toBe('Nước này không hợp lệ');
    game.send('a', 'move', { path: [at(5, 0), at(4, 1)] });
    expect(game.state.turn).toBe('b');
    expect(game.state.last).toMatchObject({ path: [at(5, 0), at(4, 1)], crowned: false });
  });

  it('a side with no move left loses', () => {
    const game = from(
      boardOf(
        '........',
        '........',
        '........',
        '........',
        '........',
        '..w.....',
        '.b......',
        '........',
      ),
    );
    game.send('a', 'move', { path: [at(6, 1), at(4, 3)] });
    expect(game.state).toMatchObject({ phase: 'over', ending: 'blocked', winner: 'a' });
    expect(game.state.last?.taken).toEqual(['w']);
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 2]);
  });

  it('kings shuffling three times draw by repetition', () => {
    const game = from(
      boardOf(
        '.......w',
        '........',
        '........',
        '........',
        '........',
        '........',
        '........',
        'B.......',
      ),
    );
    (game.state as State).board = game.state.board.replace('w', 'W');
    const shuffle = [
      ['a', [at(7, 0), at(6, 1)]],
      ['b', [at(0, 7), at(1, 6)]],
      ['a', [at(6, 1), at(7, 0)]],
      ['b', [at(1, 6), at(0, 7)]],
    ] as const;
    for (let i = 0; i < 3 && game.state.phase === 'play'; i++)
      for (const [who, path] of shuffle)
        if (game.state.phase === 'play') game.send(who, 'move', { path: [...path] });
    expect(game.state).toMatchObject({ phase: 'over', ending: 'repetition', winner: null });
  });

  it('draws by agreement; a resignation loses; the loser goes first next', () => {
    const agree = match();
    agree.send('a', 'draw', {});
    expect(agree.error('a', 'draw', {})).toBe('Bạn đã cầu hoà rồi');
    agree.send('b', 'draw', {});
    expect(agree.state.ending).toBe('agreement');

    const decline = match();
    decline.send('a', 'draw', {}).send('b', 'decline', {});
    expect(decline.state.offer).toBeNull();

    const game = match();
    game.send('b', 'resign', {});
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 2]);
    game.newMatch();
    expect(game.state.players[0]).toBe('b');
    expect(game.state.wins).toEqual({ a: 1, b: 0 });
    const alt = match({ first: 'alternate' });
    alt.send('b', 'resign', {});
    alt.newMatch();
    expect(alt.state.players[0]).toBe('b');
  });

  it('the computer takes a free piece and plays a whole Match against itself', () => {
    const board = boardOf(
      '........',
      '........',
      '...w....',
      '........',
      '...w....',
      '..b.....',
      '........',
      '........',
    );
    const move = botMove(board, 'b', seededRng(1), 'normal');
    expect(move?.captures).toEqual([at(4, 3), at(2, 3)]);

    const game = match({ level: 'easy' }, ['a', 'b']);
    let guard = 0;
    while (!game.result && guard++ < 400) {
      const s = game.state as State;
      const next = game.bot(s.turn);
      if (!next) break;
      game.send(s.turn, next.event, next.payload as object);
    }
    expect(game.result).not.toBeNull();
  });
});
