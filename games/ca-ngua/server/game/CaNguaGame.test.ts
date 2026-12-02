import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { chooseMove } from './bot.js';
import { CaNguaGame } from './CaNguaGame.js';
import {
  finishedCount,
  GATE,
  legalMoves,
  type Options,
  STABLE,
  type State,
  square,
  TOP,
} from './model.js';

const board = (horses: number[][], colors = horses.map((_, i) => i)) => ({ horses, colors });
const S = STABLE;

function match(players = ['a', 'b'], options: Partial<Options> = {}, seed = 1) {
  return testGame(new CaNguaGame(), players, {
    options: optionsSchema(manifest).parse(options),
    seed,
  });
}

/** Plays the Match with the computer for every seat until it ends; returns the session. */
function playOut(game: ReturnType<typeof match>, players: string[]) {
  for (let i = 0; i < 20_000 && !game.result; i++) {
    const id = players[game.state.turn] as string;
    const move = game.bot(id);
    if (!move) throw new Error(`no move for ${id} in ${game.state.phase}`);
    game.send(id, move.event, move.payload as object);
  }
  return game;
}

describe('movement', () => {
  it('leaves the stable only on 1 or 6', () => {
    const b = board([
      [S, S, S, S],
      [S, S, S, S],
    ]);
    for (const d of [2, 3, 4, 5]) expect(legalMoves(b, 0, d)).toEqual([]);
    expect(legalMoves(b, 0, 6).map((m) => m.to)).toEqual([0, 0, 0, 0]);
    expect(legalMoves(b, 0, 1)[0]?.path).toEqual([0]);
  });

  it('never passes a horse and never lands on its own', () => {
    const b = board([
      [0, 3, S, S],
      [S, S, S, S],
    ]);
    expect(legalMoves(b, 0, 2).find((m) => m.horse === 0)?.to).toBe(2);
    expect(legalMoves(b, 0, 3).find((m) => m.horse === 0)).toBeUndefined();
    expect(legalMoves(b, 0, 4).find((m) => m.horse === 0)).toBeUndefined();
    expect(legalMoves(b, 0, 6).find((m) => m.horse === 2)).toBeUndefined();
  });

  it('kicks an opponent at the destination, also on its start square', () => {
    // Blue (colour 1) starts at track square 13, which is red's position 13.
    const b = board([
      [10, S, S, S],
      [S, S, S, S],
    ]);
    const kickOnStart = board([
      [13, S, S, S],
      [S, S, S, S],
    ]);
    expect(legalMoves(kickOnStart, 1, 6)[0]?.kick).toEqual({ seat: 0, horse: 0 });
    const blue = board([
      [S, S, S, S],
      [0, S, S, S],
    ]);
    expect(square(1, 0)).toBe(13);
    expect(legalMoves(blue, 0, 1)).toHaveLength(4);
    const red = board([
      [10, S, S, S],
      [0, S, S, S],
    ]);
    expect(legalMoves(red, 0, 3).find((m) => m.horse === 0)?.kick).toEqual({ seat: 1, horse: 0 });
    expect(legalMoves(red, 0, 4).find((m) => m.horse === 0)).toBeUndefined();
    expect(legalMoves(b, 0, 3)[0]?.kick).toBeNull();
  });

  it('enters home only from the gate, by the rolled number, then climbs one square', () => {
    expect(
      legalMoves(
        board([
          [GATE - 2, S, S, S],
          [S, S, S, S],
        ]),
        0,
        4,
      ),
    ).toEqual([]);
    const gate = board([
      [GATE, S, S, S],
      [S, S, S, S],
    ]);
    expect(legalMoves(gate, 0, 4)[0]?.to).toBe(GATE + 4);
    expect(legalMoves(gate, 0, 6)[0]).toMatchObject({ to: TOP, finish: true });
    const in2 = board([
      [GATE + 2, S, S, S],
      [S, S, S, S],
    ]);
    expect(legalMoves(in2, 0, 3)[0]?.to).toBe(GATE + 3);
    expect(legalMoves(in2, 0, 4)).toEqual([]);
  });

  it('stacks finished horses 6, 5, 4, 3 and never passes the square needed', () => {
    const team = [TOP, GATE, S, S];
    expect(finishedCount(team)).toBe(1);
    const b = board([team, [S, S, S, S]]);
    expect(legalMoves(b, 0, 6).find((m) => m.horse === 1)).toBeUndefined();
    expect(legalMoves(b, 0, 5).find((m) => m.horse === 1)).toMatchObject({ finish: true });
    expect(legalMoves(b, 0, 6).find((m) => m.horse === 0)).toBeUndefined();
    expect(finishedCount([TOP, TOP - 1, TOP - 2, TOP - 3])).toBe(4);
    expect(finishedCount([TOP - 1, S, S, S])).toBe(0);
  });

  it('the computer prefers finishing, then kicking', () => {
    const b = board([
      [GATE, 10, S, S],
      [0, S, S, S],
    ]);
    expect(chooseMove(b, 0, 6)?.horse).toBe(0);
    expect(chooseMove(b, 0, 3)?.horse).toBe(1);
  });
});

describe('ca-ngua', () => {
  it('two players sit opposite each other; four take every colour', () => {
    expect(match().state.colors).toEqual([0, 2]);
    expect(match(['a', 'b', 'c', 'd']).state.colors).toEqual([0, 1, 2, 3]);
  });

  it('refuses out of turn, out of phase and illegal horses', () => {
    const game = match();
    const [on, off] = game.state.turn === 0 ? ['a', 'b'] : ['b', 'a'];
    expect(game.error(off as string, 'roll', {})).toBe('Chưa tới lượt bạn');
    expect(game.error(on as string, 'move', { horse: 0 })).toBe('Hãy gieo xúc xắc trước');
  });

  it('a roll with no move passes the turn, unless it is a 6', () => {
    for (let seed = 1; seed < 40; seed++) {
      const game = match(['a', 'b'], {}, seed);
      const seat = game.state.turn;
      game.send(['a', 'b'][seat] as string, 'roll', {});
      const last = game.state.last;
      if (last?.kind !== 'roll') throw new Error('expected a roll');
      if (last.stuck) {
        expect(game.state.phase).toBe('roll');
        expect(game.state.turn).toBe(last.value === 6 ? seat : 1 - seat);
      } else {
        expect([1, 6]).toContain(last.value);
        expect(game.state.phase).toBe('move');
        expect(game.error(['a', 'b'][seat] as string, 'roll', {})).toBe('Hãy chọn ngựa để đi');
      }
    }
  });

  it('the clock rolls and moves for a player who waits', () => {
    const game = match();
    expect(game.timer?.event).toBe('timeout');
    const step = game.state.step;
    game.fireTimer();
    expect(game.state.step).toBe(step + 1);
  });

  it('computer players finish a normal Match: one winner, the rest by progress', () => {
    const players = ['a', 'b', 'c'];
    const game = playOut(match(players, {}, 7), players);
    const state = game.state as State;
    expect(state.phase).toBe('over');
    const winner = state.winner as number;
    expect(finishedCount(state.horses[winner] ?? [])).toBe(4);
    const seats = game.result?.seats ?? [];
    expect(seats[winner]?.place).toBe(1);
    expect(seats.filter((s) => s.place === 1)).toHaveLength(1);
    expect(seats[winner]?.score).toBe(4);
  });

  it('a ranked Match goes on until one seat is left', () => {
    const players = ['a', 'b', 'c', 'd'];
    const game = playOut(match(players, { mode: 'ranked' }, 3), players);
    const state = game.state as State;
    expect(state.rankings).toHaveLength(4);
    const done = state.horses.filter((team) => finishedCount(team) === 4);
    expect(done).toHaveLength(3);
    expect(game.result?.seats.map((s) => s.place).sort()).toEqual([1, 2, 3, 4]);
  });

  it('the computer waits for the last move to play out', () => {
    const game = match();
    expect(game.botDelay(['a', 'b'][game.state.turn] as string)).toBeGreaterThan(1000);
  });
});
