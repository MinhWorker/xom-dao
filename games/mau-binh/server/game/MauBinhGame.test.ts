import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { bestRows } from './arrange.js';
import type { Rows } from './cards.js';
import { MauBinhGame } from './MauBinhGame.js';
import type { State, View } from './model.js';

function match(players = ['a', 'b', 'c'], rounds = 3, bots: string[] = []) {
  return testGame(new MauBinhGame(), players, {
    options: optionsSchema(manifest).parse({ rounds }),
    bots,
  });
}

/** The sorted hand split 5–5–3, as dealt. */
const split = (hand: number[]): Rows => [hand.slice(8), hand.slice(3, 8), hand.slice(0, 3)];

describe('mau-binh', () => {
  it('deals 13 cards each and hides them from the others', () => {
    const game = match();
    expect(game.state.phase).toBe('deal');
    expect(game.state.hands.map((h) => h.length)).toEqual([13, 13, 13]);
    expect(new Set(game.state.hands.flat()).size).toBe(39);
    const seen = game.view('a') as View;
    expect(seen.hand).toEqual(game.state.hands[0]);
    expect(JSON.stringify(seen)).not.toContain(JSON.stringify(game.state.hands[1]));
    expect(game.error('a', 'submit', { rows: split(game.state.hands[0] as number[]) })).toBe(
      'Chưa tới lúc xếp bài',
    );
  });

  it('shows and scores once everyone has handed in; a hand-in can be taken back', () => {
    const game = match();
    game.fireTimer();
    const { hands } = game.state as State;
    expect(game.error('a', 'submit', { rows: split(hands[1] as number[]) })).toBe(
      'Bài xếp không đúng',
    );
    game.send('a', 'submit', { rows: split(hands[0] as number[]) });
    expect((game.view('b') as View).ready).toEqual([true, false, false]);
    game.send('a', 'cancel', {});
    expect(game.state.rows[0]).toBeNull();
    game.send('a', 'submit', { rows: bestRows(hands[0] as number[]) });
    game.send('b', 'submit', { rows: bestRows(hands[1] as number[]) });
    game.send('c', 'submit', { rows: bestRows(hands[2] as number[]) });
    expect(game.state.phase).toBe('show');
    const result = game.state.results[0];
    expect(result?.points.reduce((x, y) => x + y, 0)).toBe(0);
    expect(game.state.points).toEqual(result?.points);
  });

  it('time running out arranges for whoever is late; the last round ends the Match', () => {
    const game = match(['a', 'b'], 1);
    game.fireTimer();
    game.fireTimer();
    expect(game.state.phase).toBe('show');
    expect(game.state.results[0]?.auto).toEqual([true, true]);
    game.fireTimer();
    expect(game.state.phase).toBe('over');
    const { points } = game.state;
    expect(game.result?.seats.map((s) => s.place)).toEqual(
      points.map((p) => 1 + points.filter((q) => q > p).length),
    );
  });

  it('the computer hands in valid rows quickly enough', () => {
    const game = match(['a', 'b'], 3, ['b']);
    game.fireTimer();
    const t = performance.now();
    const move = game.bot('b');
    expect(performance.now() - t).toBeLessThan(200);
    expect(move?.event).toBe('submit');
    game.send('b', 'submit', move?.payload as object);
    expect((game.view('a') as View).ready).toEqual([false, true]);
  });
});
