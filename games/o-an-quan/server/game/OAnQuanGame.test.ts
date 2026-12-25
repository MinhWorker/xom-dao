import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { botMove } from './bot.js';
import { type Board, type Options, QUIET_LIMIT, type State } from './model.js';
import { OAnQuanGame } from './OAnQuanGame.js';
import { type Step, sow, startBoard } from './rules.js';

function match(options: Partial<Options> = {}, bots: string[] = []) {
  return testGame(new OAnQuanGame(), ['a', 'b'], {
    options: optionsSchema(manifest).parse(options),
    bots,
  });
}

/** A Match where the board is `dan` with mandarins on `quan`, a to move. */
function from(dan: number[], quan: number[], options: Partial<Options> = {}) {
  const game = match(options);
  (game.state as State).board = { dan, quan };
  return game;
}

const total = ({ board, taken }: State) =>
  board.dan.reduce((sum, n) => sum + n, 0) + taken[0].dan + taken[1].dan;

describe('rules', () => {
  it('sows on from the next square while it has stones, then takes beyond an empty one', () => {
    const steps: Step[] = [];
    const { board, gain, stop } = sow(startBoard(), 2, 1, false, steps);
    // The stones of 2 end on 7 and those of 8 on 1: 2 is empty, so the six on 3 are taken.
    expect(steps.filter((s) => s.kind === 'lift').map((s) => s.at)).toEqual([2, 8]);
    expect(
      steps
        .filter((s) => s.kind === 'drop')
        .slice(0, 6)
        .map((s) => s.at),
    ).toEqual([3, 4, 5, 6, 7, 9]);
    expect(stop).toBe('took');
    expect(gain).toEqual({ dan: 6, quan: 0 });
    expect(gain.dan + board.dan.reduce((a, b) => a + b, 0)).toBe(50);
  });

  it('takes what lies beyond an empty square, again and again', () => {
    const board: Board = { dan: [1, 0, 0, 4, 0, 0, 3, 0, 0, 2, 0, 5], quan: [11] };
    const { gain, stop, board: after } = sow(board, 0, 1, false);
    expect(stop).toBe('took');
    expect(gain).toEqual({ dan: 4, quan: 0 });
    // Two empty squares, 4 and 5, keep the 3 on 6.
    expect(after.dan[6]).toBe(3);
    const chain: Board = { dan: [1, 0, 0, 4, 0, 6, 0, 3, 0, 0, 2, 5], quan: [11] };
    expect(sow(chain, 0, 1, false).gain).toEqual({ dan: 13, quan: 0 });
  });

  it('never lifts a mandarin’s square', () => {
    const board: Board = { dan: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], quan: [5, 11] };
    const { stop, gain } = sow(board, 3, 1, true);
    expect(stop).toBe('quan');
    expect(gain).toEqual({ dan: 0, quan: 0 });
  });

  it('spares a young mandarin unless the Room allows it', () => {
    const board: Board = { dan: [0, 0, 1, 0, 0, 4, 1, 0, 0, 0, 0, 0], quan: [5, 11] };
    expect(sow(board, 2, 1, false)).toMatchObject({ stop: 'young', gain: { dan: 0, quan: 0 } });
    expect(sow(board, 2, 1, true)).toMatchObject({ stop: 'took', gain: { dan: 4, quan: 1 } });
    const grown: Board = { ...board, dan: board.dan.with(5, 5) };
    expect(sow(grown, 2, 1, false).gain).toEqual({ dan: 5, quan: 1 });
  });
});

describe('o-an-quan', () => {
  it('a moves first and only from squares of their own with stones', () => {
    const game = match();
    expect(game.state).toMatchObject({ players: ['a', 'b'], turn: 0, phase: 'play' });
    expect(game.error('b', 'sow', { square: 7, dir: 1 })).toBe('Chưa tới lượt bạn');
    expect(game.error('a', 'sow', { square: 7, dir: 1 })).toBe('Ô này không phải của bạn');
    expect(game.error('a', 'sow', { square: 5, dir: 1 })).toBe('Không được bốc ô quan');
    game.send('a', 'sow', { square: 2, dir: 1 });
    expect(game.state.turn).toBe(1);
    expect(game.state.last).toMatchObject({ side: 0, square: 2, dir: 1 });
    expect(total(game.state)).toBe(50);
    const bare = from([0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0], [5, 11]);
    expect(bare.error('a', 'sow', { square: 0, dir: 1 })).toBe('Ô này hết sỏi rồi');
  });

  it('an empty row is dealt a stone a square from its owner, who may owe them', () => {
    const game = from([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [5, 11]);
    game.send('a', 'sow', { square: 1, dir: 1 });
    expect(game.state.last?.dealt).toBe(1);
    expect(game.state.board.dan.slice(6, 11)).toEqual([1, 1, 1, 1, 1]);
    expect(game.state.taken[1]).toEqual({ dan: -5, quan: 0 });
  });

  it('ends when both mandarins’ squares are bare; each keeps the stones of their row', () => {
    const game = from([0, 0, 1, 0, 0, 6, 2, 0, 1, 0, 0, 0], [5]);
    game.send('a', 'sow', { square: 2, dir: 1 });
    expect(game.state).toMatchObject({ phase: 'over', ending: 'cleared', winner: 'a' });
    expect(game.state.taken).toEqual([
      { dan: 7, quan: 1 },
      { dan: 3, quan: 0 },
    ]);
    expect(game.result?.seats.map(({ place, score }) => [place, score])).toEqual([
      [1, 17],
      [2, 3],
    ]);
  });

  it('ends after many turns without a capture, and equal points draw', () => {
    const game = from([0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], [5, 11]);
    (game.state as State).quiet = QUIET_LIMIT - 1;
    game.send('a', 'sow', { square: 1, dir: 1 });
    expect(game.state).toMatchObject({ phase: 'over', ending: 'quiet', winner: null });
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 1]);
  });

  it('who resigns or leaves loses, and the loser goes first next', () => {
    const game = match();
    game.send('b', 'resign', {});
    expect(game.state).toMatchObject({ ending: 'resign', winner: 'a' });
    game.newMatch();
    expect(game.state.players).toEqual(['b', 'a']);
    game.leave('b');
    expect(game.state).toMatchObject({ ending: 'leave', winner: 'a' });
  });

  it('the computer takes a mandarin it can reach', () => {
    const board: Board = { dan: [2, 0, 1, 0, 0, 8, 3, 2, 2, 2, 2, 6], quan: [5, 11] };
    for (const level of ['normal', 'hard'] as const)
      expect(botMove(board, 0, 0, false, seededRng(3), level)).toEqual({ square: 2, dir: 1 });
  });

  it('two computers play a whole Match', () => {
    const game = match({ level: 'easy' }, ['a', 'b']);
    let guard = 0;
    while (!game.result && guard++ < 600) {
      const { players, turn } = game.state as State;
      const next = game.bot(players[turn]);
      if (!next) break;
      game.send(players[turn], next.event, next.payload as object);
      if (game.state.board.quan.length) expect(total(game.state)).toBeLessThanOrEqual(50);
    }
    expect(game.result).not.toBeNull();
  });
});
