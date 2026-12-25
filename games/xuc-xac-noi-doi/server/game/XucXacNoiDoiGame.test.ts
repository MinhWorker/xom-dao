import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { atLeast, decide } from './bot.js';
import type { State, View } from './model.js';
import { beats, claimProblem, leastCount, matching } from './rules.js';
import { XucXacNoiDoiGame } from './XucXacNoiDoiGame.js';

const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const parse = (options: object = {}) => optionsSchema(manifest).parse(options);

/** A Match whose first round has these dice, the first seat to claim. */
function table(dice: number[][], options: object = {}) {
  class Dealt extends XucXacNoiDoiGame {
    override onStart(ctx: Parameters<XucXacNoiDoiGame['onStart']>[0]): State {
      return { ...super.onStart(ctx), dice, turn: 0 };
    }
  }
  return testGame(new Dealt(), IDS.slice(0, dice.length), { options: parse(options) });
}

describe('claims', () => {
  it('go up by dice, or by face with as many dice', () => {
    expect(beats({ count: 3, face: 4 }, { count: 3, face: 3 })).toBe(true);
    expect(beats({ count: 4, face: 2 }, { count: 3, face: 6 })).toBe(true);
    expect(beats({ count: 3, face: 3 }, { count: 3, face: 3 })).toBe(false);
    expect(beats({ count: 2, face: 6 }, { count: 3, face: 2 })).toBe(false);
  });

  it('are at least what the table allows', () => {
    const seen = { wild: true, bids: [{ seat: 0, count: 3, face: 4 }], counts: [5, 5] };
    expect(leastCount(seen, 5)).toBe(3);
    expect(leastCount(seen, 4)).toBe(4);
    expect(claimProblem(seen, { count: 11, face: 5 })).toBe('Cả bàn không đủ xúc xắc');
    expect(claimProblem(seen, { count: 5, face: 1 })).toBe('Không đoán được mặt này');
    expect(claimProblem({ ...seen, wild: false }, { count: 5, face: 1 })).toBeNull();
  });

  it('count ones for every face only when they are wild', () => {
    expect(matching([1, 1, 3, 4], 3, true)).toBe(3);
    expect(matching([1, 1, 3, 4], 3, false)).toBe(1);
  });
});

describe('a Match', () => {
  it('deals everyone the dice of the options', () => {
    const game = testGame(new XucXacNoiDoiGame(), IDS, { options: parse({ dice: 4 }) });
    expect((game.view('a') as View).counts).toEqual([4, 4, 4, 4, 4, 4]);
  });

  it('hides the others dice until the reveal, from watchers too', () => {
    const game = table([
      [2, 3, 4],
      [1, 5, 6],
      [2, 2, 2],
    ]);
    const seen = () => (game.view('a') as View).dice;
    expect(seen()).toEqual([[2, 3, 4], null, null]);
    game.send('a', 'bid', { count: 1, face: 2 });
    expect(seen()).toEqual([[2, 3, 4], null, null]);
    expect((game.view(null as unknown as string) as View).dice).toEqual([null, null, null]);
    game.send('b', 'call', {});
    expect(seen()).toEqual([
      [2, 3, 4],
      [1, 5, 6],
      [2, 2, 2],
    ]);
  });

  it('takes a die from whoever claimed too much', () => {
    const game = table([
      [2, 3, 4],
      [2, 5, 6],
    ]);
    game.send('a', 'bid', { count: 3, face: 2 });
    game.send('b', 'call', {});
    expect(game.state.verdict).toEqual({ caller: 1, bidder: 0, total: 2, honest: false, loser: 0 });
    game.fireTimer();
    expect((game.view('a') as View).counts).toEqual([2, 3]);
    expect(game.state).toMatchObject({ phase: 'bid', round: 2, turn: 0, bids: [], verdict: null });
  });

  it('takes a die from whoever called a true claim', () => {
    const game = table([
      [2, 3, 4],
      [1, 5, 6],
    ]);
    game.send('a', 'bid', { count: 2, face: 2 });
    game.send('b', 'call', {});
    expect(game.state.verdict).toMatchObject({ total: 2, honest: true, loser: 1 });
    game.fireTimer();
    expect((game.view('a') as View).counts).toEqual([3, 2]);
    expect(game.state.turn).toBe(1);
  });

  it('refuses moves out of turn, low claims and a call with no claim', () => {
    const game = table([
      [2, 3],
      [4, 5],
    ]);
    expect(game.error('b', 'bid', { count: 1, face: 2 })).toBe('Chưa tới lượt bạn');
    expect(game.error('a', 'call', {})).toBe('Chưa có ai đoán');
    game.send('a', 'bid', { count: 2, face: 3 });
    expect(game.error('b', 'bid', { count: 2, face: 3 })).toBe('Phải đoán cao hơn người trước');
    game.send('b', 'call', {});
    expect(game.error('b', 'bid', { count: 3, face: 3 })).toBe('Đang đếm xúc xắc');
  });

  it('passes over who is out and ends with places in the order they went', () => {
    const game = table([[2], [3], [4, 4]]);
    game.send('a', 'bid', { count: 4, face: 6 });
    game.send('b', 'call', {});
    game.fireTimer();
    expect(game.state).toMatchObject({ out: [0], turn: 1 });
    game.send('b', 'bid', { count: 3, face: 6 });
    game.send('c', 'call', {});
    const { loser } = game.state.verdict as { loser: number };
    game.fireTimer();
    if (loser === 1) expect(game.result?.seats.map((s) => s.place)).toEqual([3, 2, 1]);
    else expect(game.result).toBeNull();
  });

  it('plays a turn that runs out', () => {
    const game = table([
      [2, 3],
      [4, 5],
    ]);
    game.fireTimer();
    expect(game.state.bids).toHaveLength(1);
    expect(game.state.turn).toBe(1);
  });

  it('is played to its end by computers, whatever the seats and options', () => {
    for (const seats of [2, 3, 6])
      for (const wild of [true, false]) {
        const ids = IDS.slice(0, seats);
        const game = testGame(new XucXacNoiDoiGame(), ids, {
          options: parse({ dice: 3, wild }),
          bots: ids,
          seed: seats,
        });
        for (let i = 0; i < 2000 && !game.result; i++) {
          if (game.state.phase === 'reveal') game.fireTimer();
          else {
            const id = ids[game.state.turn] as string;
            const move = game.bot(id);
            expect(move).not.toBeNull();
            game.send(id, move?.event ?? '', move?.payload as object);
          }
        }
        expect(game.result?.seats.map((s) => s.place).sort()).toEqual(ids.map((_, i) => i + 1));
      }
  });
});

describe('the computer', () => {
  it('knows its odds', () => {
    expect(atLeast(1, [0.5, 0.5])).toBeCloseTo(0.75);
    expect(atLeast(0, [])).toBe(1);
    expect(atLeast(2, [0.5])).toBe(0);
  });

  const seen = { wild: true, seat: 1, counts: [2, 2] };
  it('calls what its dice make impossible', () => {
    const bids = [{ seat: 0, count: 4, face: 5 }];
    for (let seed = 1; seed < 20; seed++)
      expect(decide({ ...seen, own: [3, 4], bids }, seededRng(seed))).toBeNull();
  });

  it('never calls what its own dice make true', () => {
    const bids = [{ seat: 0, count: 2, face: 5 }];
    for (let seed = 1; seed < 20; seed++)
      expect(decide({ ...seen, own: [5, 5], bids }, seededRng(seed))).not.toBeNull();
  });
});
