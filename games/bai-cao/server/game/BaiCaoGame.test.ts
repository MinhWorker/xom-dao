import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { BaiCaoGame } from './BaiCaoGame.js';
import { compareHands, handName, handOf } from './cards.js';
import { type State, TIMES, type View } from './model.js';

/** A card from its rank (0 = A … 12 = K) and suit (0 ♣ … 3 ♦). */
const card = (rank: number, suit = 0) => rank * 4 + suit;

function match(players = ['a', 'b', 'c'], rounds = 5, bots: string[] = []) {
  return testGame(new BaiCaoGame(), players, {
    options: optionsSchema(manifest).parse({ rounds }),
    bots,
  });
}

describe('hands', () => {
  it('counts the last digit of the points; Ba Tây beats everything', () => {
    expect(handOf([card(8), card(9), card(10)]).points).toBe(9);
    expect(handName(handOf([card(4), card(4, 1), card(9)]))).toBe('Bù');
    expect(handName(handOf([card(10), card(11), card(12)]))).toBe('Ba Tây');
    const tay = handOf([card(10), card(11), card(12)]);
    const nine = handOf([card(8), card(9), card(11)]);
    expect(compareHands(tay, nine)).toBeGreaterThan(0);
  });

  it('level points go to the strongest card, then the suit', () => {
    const a = handOf([card(12, 3), card(1), card(2)]);
    const b = handOf([card(12, 0), card(1, 1), card(2, 1)]);
    expect(a.points).toBe(b.points);
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
});

describe('bai-cao', () => {
  it('everyone but the dealer bets, then three cards each are dealt and hidden', () => {
    const game = match();
    expect(game.state).toMatchObject({ phase: 'bet', dealer: 0, round: 1 });
    expect(game.error('a', 'bet', { amount: 10 })).toBe('Nhà cái không đặt cược');
    expect(game.error('b', 'bet', { amount: 7 })).toBe('Mức cược không hợp lệ');
    game.send('b', 'bet', { amount: 10 });
    expect(game.error('b', 'bet', { amount: 5 })).toBe('Bạn đã đặt cược');
    game.send('c', 'bet', { amount: 20 });
    expect(game.state.phase).toBe('reveal');
    expect(game.state.hands.every((h) => h.length === 3)).toBe(true);
    const seen = game.view('a') as View;
    expect(seen.hands[0]).toHaveLength(3);
    expect(seen.hands[1]).toBeNull();
    game.assertHidden?.('a', (v: View) => v.hands[1]);
  });

  it('counts each hand against the dealer once all have turned over', () => {
    const game = match();
    game.send('b', 'bet', { amount: 10 }).send('c', 'bet', { amount: 20 });
    const state = game.state as State;
    state.hands = [
      [card(4), card(1), card(0)],
      [card(8), card(9), card(11)],
      [card(10), card(11), card(12)],
    ];
    game.send('a', 'reveal', {}).send('b', 'reveal', {}).send('c', 'reveal', {});
    expect(game.state.phase).toBe('showdown');
    expect(game.state.results).toEqual([
      { seat: 1, delta: 10 },
      { seat: 2, delta: 40 },
      { seat: 0, delta: -50 },
    ]);
    expect(game.state.points).toEqual([-50, 10, 40]);
  });

  it('timers bet the least, turn every hand over and pass the deal round the table', () => {
    const game = match(['a', 'b'], 5);
    game.fireTimer();
    expect(game.state.phase).toBe('reveal');
    expect(game.state.bets).toEqual([null, 5]);
    game.fireTimer();
    expect(game.state.phase).toBe('showdown');
    game.fireTimer();
    expect(game.state).toMatchObject({ phase: 'bet', dealer: 1, round: 2 });
    expect(TIMES.bet).toBeGreaterThan(0);
  });

  it('ends after the last round with places by points', () => {
    const game = match(['a', 'b'], 5);
    for (let i = 0; i < 15 && !game.result; i++) game.fireTimer();
    expect(game.state.phase).toBe('over');
    const { points } = game.state;
    const places = game.result?.seats.map((s) => s.place);
    expect(places).toEqual(points.map((p) => 1 + points.filter((q) => q > p).length));
    expect(points.reduce((x, y) => x + y, 0)).toBe(0);
  });

  it('the computer bets and turns its cards over', () => {
    const game = match(['a', 'b'], 5, ['b']);
    const bet = game.bot('b');
    expect(bet?.event).toBe('bet');
    game.send('b', bet?.event as string, bet?.payload as object);
    expect(game.state.phase).toBe('reveal');
    expect(game.bot('b')?.event).toBe('reveal');
  });
});
