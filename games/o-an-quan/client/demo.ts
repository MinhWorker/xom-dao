/**
 * `?demo[=seed]`: Matches in the page with no server, for looking at the client: two computers, or
 * with `play` the player against one. `skip=<n>` starts n moves in; `board=<12 numbers>` (with `q`
 * after a mandarin's) and `moves=<square><+|->,...` play given moves from a given board.
 */
import type { BridgeSeat } from '@xomdao/bridge';
import { botMove } from '../server/game/bot.js';
import type { Board, Dir, State, Taken } from '../server/game/model.js';
import { afterMove } from '../server/game/OAnQuanGame.js';
import { pointsOf, startBoard } from '../server/game/rules.js';
import { dice } from './art.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view?: State;
}

const THINK_MS = 700;
const REST_MS = 6000;

function boardFrom(text: string | null): Board {
  if (!text) return startBoard();
  const parts = text.split(',');
  return {
    dan: parts.map((part) => Number.parseInt(part, 10) || 0),
    quan: parts.flatMap((part, i) => (part.endsWith('q') ? [i] : [])),
  };
}

function ended(state: State, ending: State['ending']): State {
  const [a, b] = state.taken.map(pointsOf) as [number, number];
  const winner = a === b ? null : state.players[a > b ? 0 : 1];
  return { ...state, phase: 'over', ending, winner };
}

/** Starts the play; `show` settles once a push has been shown. */
export function demo(query: URLSearchParams, show: (push: Push) => Promise<void>) {
  const rng = dice(Number(query.get('demo')) || 1);
  const human = query.has('play');
  const given = (query.get('moves') ?? '').split(',').filter(Boolean);
  /** `taken=24q,15`: what each has taken, with `q` for a mandarin. */
  const [mine, theirs] = (query.get('taken') ?? '0,0').split(',').map((text) => ({
    dan: Number.parseInt(text, 10) || 0,
    quan: text.endsWith('q') ? 1 : 0,
  })) as [Taken, Taken];
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
  let answer: ((move: { square: number; dir: Dir }) => void) | null = null;

  const next = (state: State) => {
    const side = state.turn;
    const text = given.shift();
    if (text)
      return { square: Number.parseInt(text, 10), dir: text.endsWith('-') ? -1 : 1 } as const;
    const [a, b] = state.taken.map(pointsOf) as [number, number];
    return botMove(
      state.board,
      side,
      side ? b - a : a - b,
      state.young,
      rng,
      side ? 'easy' : 'normal',
    );
  };

  const match = async (n: number) => {
    const matchId = `demo-${n}`;
    let state: State = {
      board: boardFrom(query.get('board')),
      players: ['demo-a', 'demo-b'],
      taken: [mine, theirs],
      turn: 0,
      last: null,
      turns: 0,
      quiet: 0,
      young: false,
      phase: 'play',
      winner: null,
      ending: null,
    };
    let skip = n === 1 ? Number(query.get('skip')) || 0 : 0;
    while (skip-- > 0) {
      const move = next(state);
      const after = move && afterMove(state, move.square, move.dir);
      if (!after || after.ending) break;
      state = after.state;
    }
    await show({ matchId, status: 'playing', view: state });
    while (state.phase === 'play') {
      let move: { square: number; dir: Dir } | null;
      if (human && state.turn === 0 && !given.length)
        move = await new Promise<{ square: number; dir: Dir }>((done) => {
          answer = done;
        });
      else {
        await rest(THINK_MS);
        move = next(state);
      }
      if (!move) break;
      const after = afterMove(state, move.square, move.dir);
      state = after.ending ? ended(after.state, after.ending) : after.state;
      await show({ matchId, status: 'playing', view: state });
    }
    await rest(REST_MS);
    if (!query.has('once')) void match(n + 1);
  };
  void match(1);
  const seats: BridgeSeat[] = ['Minh', 'Lan'].map((name, i) => ({
    id: i ? 'demo-b' : 'demo-a',
    name,
    bot: false,
  }));
  return { seats, sow: (square: number, dir: Dir) => answer?.({ square, dir }) };
}
