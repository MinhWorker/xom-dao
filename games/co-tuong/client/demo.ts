/** `?demo[=seed]`: two computers play Match after Match in the page, for looking at the client with no
 * server. `?stage=<position>&moves=h2e2,h9g7` instead waits at a position (the pieces of a FEN, `start`
 * for the first one; a last ` b` gives Black the move): each `coTuong.go()` plays the next move. `&as=b`
 * sits at Black's side, `&low` draws the low graphics, `&labels=viet` the Vietnamese names. */
import type { BridgeSeat } from '@xomdao/bridge';
import type { State } from '../server/game/model.js';
import { search } from '../server/game/search.js';
import { findMove, fromOf, Position, START, toOf } from '../server/game/xiangqi.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: State;
}

const THINK_MS = 950;
const REST_MS = 6500;

const PLAYERS: State['players'] = ['demo-r', 'demo-b'];
const SEATS = PLAYERS.map((id, k) => ({
  id,
  name: k ? 'Quân Đen' : 'Quân Đỏ',
  bot: true,
})) as BridgeSeat[];

const opening = (board: string, red: boolean, wins: Record<string, number>): State => ({
  board,
  players: PLAYERS,
  turn: PLAYERS[red ? 0 : 1],
  ply: 0,
  quiet: 0,
  keys: [],
  checks: [],
  last: null,
  offer: null,
  phase: 'play',
  winner: null,
  ending: null,
  wins,
});

/** The state after `m`, which it plays on `pos`; `enough` ends the Match in a draw. */
function after(state: State, pos: Position, m: number, enough = false): State {
  const [from, to] = [fromOf(m), toOf(m)];
  const taken = state.board[to] === '.' ? null : (state.board[to] as string);
  pos.make(m);
  const check = pos.inCheck();
  const beaten = !pos.legal().length;
  const winner = beaten ? state.turn : null;
  return {
    ...state,
    board: pos.boardString(),
    turn: state.turn === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0],
    ply: state.ply + 1,
    last: { from, to, taken, check },
    phase: beaten || enough ? 'over' : 'play',
    winner,
    ending: beaten ? (check ? 'checkmate' : 'stalemate') : enough ? 'quiet' : null,
    wins: winner ? { ...state.wins, [winner]: (state.wins[winner] ?? 0) + 1 } : state.wins,
  };
}

/** Waits at the position `text`; returns what plays the next of `moves`. */
export function stage(text: string, moves: string[], show: (push: Push) => void) {
  const [placement = '', side] = text.split(' ');
  const board =
    placement === 'start'
      ? START
      : placement.replaceAll('/', '').replace(/\d/g, (n) => '.'.repeat(Number(n)));
  const red = side !== 'b';
  const pos = Position.from(board, red ? 'r' : 'b');
  // Some move was played before, so that nothing is set out.
  let state = { ...opening(board, red, { 'demo-r': 1, 'demo-b': 0 }), ply: 2 };
  const point = (name: string) => 'abcdefghi'.indexOf(name[0] ?? '') + (9 - Number(name[1])) * 9;
  show({ matchId: 'stage', status: 'playing', view: state });
  const next = () => {
    const name = moves.shift();
    const m = name && findMove(pos, point(name), point(name.slice(2)));
    if (!m) return;
    state = after(state, pos, m);
    show({ matchId: 'stage', status: state.phase === 'over' ? 'over' : 'playing', view: state });
  };
  return { seats: SEATS, next };
}

/** Starts the play, giving every push to `show`. Returns who sits at the table. */
export function demo(seed: number, show: (push: Push) => void): BridgeSeat[] {
  let s = (seed * 7919) % 2147483647;
  const rng = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

  const match = async (n: number, wins: Record<string, number>) => {
    const matchId = `demo-${n}`;
    const pos = Position.from(START, 'r');
    let state = opening(START, true, wins);
    show({ matchId, status: 'playing', view: state });
    await rest(1200);
    while (state.phase === 'play') {
      await rest(THINK_MS);
      // Red plays the better, so that most Matches end in mate.
      const red = state.turn === PLAYERS[0];
      const { move, scored } = search(pos, red ? 9000 : 900, [], red ? 64 : 2, red ? 15 : 90);
      const fair = scored.slice(0, red && state.ply > 12 ? 1 : 2);
      const m = fair[Math.floor(rng() * fair.length)]?.move ?? move;
      state = after(state, pos, m, state.ply > 200);
      show({ matchId, status: state.phase === 'over' ? 'over' : 'playing', view: state });
    }
    await rest(REST_MS);
    void match(n + 1, state.wins);
  };
  void match(1, { 'demo-r': 0, 'demo-b': 0 });
  return SEATS;
}
