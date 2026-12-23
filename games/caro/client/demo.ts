/** `?demo[=seed]`: two computers play Match after Match in the page, for looking at the client with no
 * server. `&as=o` sits at O's side, `&play` leaves that side to you, `&low` draws the low graphics,
 * `&skip=<n>` starts `n` marks in, `&moves=4.4,3.4,...` plays these marks first and `&tie` starts one
 * mark before a draw. */
import type { BridgeSeat } from '@xomdao/bridge';
import { at, grow, isDraw, newBoard, place, winningLine } from '../server/game/board.js';
import { botMove } from '../server/game/bot.js';
import { MAX_SIDE, type Point, type State } from '../server/game/model.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: State;
}

const THINK_MS = 900;
const REST_MS = 6000;
const PLAYERS: State['players'] = ['demo-x', 'demo-o'];

const opening = (wins: State['wins']): State => ({
  board: newBoard(),
  players: PLAYERS,
  turn: PLAYERS[0],
  last: null,
  line: null,
  wins,
});

/** A full board where nobody has five, but for its middle cell: O there makes it a draw. */
export function nearlyTied(wins: State['wins']): State {
  const free = 7 * MAX_SIDE + 7;
  const cells = Array.from({ length: MAX_SIDE ** 2 }, (_, i) => {
    if (i === free) return null;
    if (Math.abs(i - free) <= 2) return 'X';
    return ((i % MAX_SIDE) + 2 * Math.floor(i / MAX_SIDE)) % 4 < 2 ? 'X' : 'O';
  });
  const board = { left: -3, top: -3, cols: MAX_SIDE, rows: MAX_SIDE, cells };
  return { ...opening(wins), board, turn: PLAYERS[1], last: { x: 0, y: 0 } };
}

export interface Demo {
  seats: BridgeSeat[];
  me: string;
  /** Plays a mark for the side that the page holds. */
  place(p: Point): void;
}

/** Starts the play, giving every push to `show`. */
export function demo(query: URLSearchParams, show: (push: Push) => void): Demo {
  let s = ((Number(query.get('demo')) || 1) * 7919) % 2147483647;
  const rng = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const skip = Number(query.get('skip')) || 0;
  const me = PLAYERS[query.get('as') === 'o' ? 1 : 0];
  const script = (query.get('moves')?.split(',') ?? []).map((move) => {
    const [x, y] = move.split('.').map(Number);
    return { x, y } as Point;
  });
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
  let tapped: ((p: Point) => void) | null = null;

  const mark = (state: State, p: Point): State => {
    const by = state.turn === PLAYERS[0] ? 'X' : 'O';
    const board = place(state.board, p, by);
    const line = winningLine(board);
    const { turn, wins } = state;
    return {
      ...state,
      board: line ? board : grow(board, p),
      turn: turn === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0],
      last: p,
      line,
      wins: line ? { ...wins, [turn]: (wins[turn] ?? 0) + 1 } : wins,
    };
  };

  const match = async (n: number, wins: State['wins']) => {
    const matchId = `demo-${n}`;
    let state = query.has('tie') ? nearlyTied(wins) : opening(wins);
    const queue = query.has('tie') ? [{ x: 4, y: 4 }] : [...script];
    const next = () =>
      queue.shift() ?? (botMove(state, state.turn, rng, rng() < 0.5 ? 'normal' : 'easy') as Point);
    const over = () => !!state.line || isDraw(state.board);
    for (let i = 0; i < skip && !over(); i++) state = mark(state, next());
    show({ matchId, status: 'playing', view: state });
    await rest(1500);
    while (!over()) {
      let p: Point;
      if (query.has('play') && state.turn === me) {
        p = await new Promise<Point>((tap) => {
          tapped = tap;
        });
        if (at(state.board, p) !== null) continue;
      } else {
        await rest(THINK_MS);
        p = next();
      }
      state = mark(state, p);
      show({ matchId, status: over() ? 'over' : 'playing', view: state });
    }
    await rest(REST_MS);
    void match(n + 1, state.wins);
  };
  window.setTimeout(() => void match(1, { [PLAYERS[0]]: 0, [PLAYERS[1]]: 0 }));
  return {
    me,
    place: (p) => tapped?.(p),
    seats: PLAYERS.map((id, k) => ({
      id,
      name: k ? 'Bút Xanh' : 'Bút Đỏ',
      bot: id !== me,
    })) as BridgeSeat[],
  };
}
