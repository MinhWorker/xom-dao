/** `?demo[=seed]`: two computers play Match after Match in the page, for looking at the client with no
 * server. `?stage=<fen>&moves=e2e4,e7e8q` instead waits at a position: each `coVua.go()` plays the next
 * move. `&as=b` sits at Black's side, `&low` draws the low graphics. */
import type { BridgeSeat } from '@xomdao/bridge';
import { fen, findMove, fromOf, Position, START, sq64, toOf } from '../server/game/chess.js';
import type { State } from '../server/game/model.js';
import { search } from '../server/game/search.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: State;
}

const THINK_MS = 850;
const REST_MS = 6500;

const PLAYERS: State['players'] = ['demo-w', 'demo-b'];
const SEATS = PLAYERS.map((id, k) => ({
  id,
  name: k ? 'Quân Đen' : 'Quân Trắng',
  bot: true,
})) as BridgeSeat[];

const opening = (pos: Position, wins: Record<string, number>): State => ({
  board: pos.boardString(),
  players: PLAYERS,
  turn: PLAYERS[pos.side === 0 ? 0 : 1],
  castling: 'KQkq',
  ep: -1,
  half: 0,
  full: 1,
  keys: [],
  sans: [],
  last: null,
  offer: null,
  phase: 'play',
  winner: null,
  ending: null,
  wins,
});

/** The state after `m`, which it plays on `pos`. */
function after(state: State, pos: Position, m: number, enough = false): State {
  const [from, to] = [sq64(fromOf(m)), sq64(toOf(m))];
  const san = pos.san(m);
  const line = from - (from % 8);
  const rook = san.startsWith('O-O-O')
    ? { from: line, to: line + 3 }
    : san.startsWith('O-O')
      ? { from: line + 7, to: line + 5 }
      : undefined;
  pos.make(m);
  const check = pos.inCheck();
  const over = !pos.legal().length || enough;
  const winner = over && check ? state.turn : null;
  return {
    ...state,
    board: pos.boardString(),
    turn: state.turn === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0],
    sans: [...state.sans, san],
    last: { from, to, san, capture: san.includes('x'), check, rook },
    phase: over ? 'over' : 'play',
    winner,
    ending: over ? (check ? 'checkmate' : 'stalemate') : null,
    wins: winner ? { ...state.wins, [winner]: (state.wins[winner] ?? 0) + 1 } : state.wins,
  };
}

/** Waits at the position `text` (FEN); returns what plays the next of `moves`. */
export function stage(text: string, moves: string[], show: (push: Push) => void) {
  const pos = fen(text);
  let state = opening(pos, { 'demo-w': 1, 'demo-b': 0 });
  const square = (name: string) => 'abcdefgh'.indexOf(name[0] ?? '') + (8 - Number(name[1])) * 8;
  // Some move was played before, so that nothing is set out.
  state = { ...state, sans: ['e4'] };
  show({ matchId: 'stage', status: 'playing', view: state });
  const next = () => {
    const name = moves.shift();
    const m = name && findMove(pos, square(name), square(name.slice(2)), name[4]);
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
    const pos = Position.from(START, 'w', 'KQkq', -1, 0, 1);
    let state = opening(pos, wins);
    show({ matchId, status: 'playing', view: state });
    await rest(1200);
    while (state.phase === 'play') {
      await rest(THINK_MS);
      // White plays the better, so that most Matches end in mate.
      const white = state.turn === PLAYERS[0];
      const { move, scored } = search(pos, white ? 9000 : 900, [], white ? 64 : 2, white ? 15 : 90);
      const fair = scored.slice(0, white && state.sans.length > 12 ? 1 : 2);
      const m = fair[Math.floor(rng() * fair.length)]?.move ?? move;
      state = after(state, pos, m, state.sans.length > 200);
      show({ matchId, status: state.phase === 'over' ? 'over' : 'playing', view: state });
    }
    await rest(REST_MS);
    void match(n + 1, state.wins);
  };
  void match(1, { 'demo-w': 0, 'demo-b': 0 });
  return SEATS;
}
