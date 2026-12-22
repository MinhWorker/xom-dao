/** `?demo[=seed]`: two computers play Match after Match in the page, for looking at the client with no
 * server. `&as=w` sits at White's side, `&low` draws the low graphics, `&skip=<n>` starts `n` moves in,
 * `&end=<n>` has both pass from move `n` on and `&resign` has the one to move give up there instead. */
import type { BridgeSeat } from '@xomdao/bridge';
import { count, hash } from '../server/game/board.js';
import { botMove, deadStones } from '../server/game/bot.js';
import { BLACK, EMPTY, SIZE, type State, WHITE } from '../server/game/model.js';
import { tryPlay } from './present.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: State;
}

const THINK_MS = 700;
const REST_MS = 9000;

const PLAYERS: State['players'] = ['demo-b', 'demo-w'];

export const opening = (players: State['players'], wins: Record<string, number>): State => {
  const board = new Array(SIZE * SIZE).fill(EMPTY);
  return {
    size: SIZE,
    board,
    players,
    turn: players[0],
    phase: 'play',
    last: null,
    passes: 0,
    captures: { [players[0]]: 0, [players[1]]: 0 },
    moves: 0,
    seen: [hash(board)],
    dead: [],
    agreed: [],
    count: null,
    winner: null,
    ending: null,
    wins,
  };
};

/** Starts the play, giving every push to `show`. Returns who sits at the table. */
export function demo(query: URLSearchParams, show: (push: Push) => void): BridgeSeat[] {
  let s = ((Number(query.get('demo')) || 1) * 7919) % 2147483647;
  const rng = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const skip = Number(query.get('skip')) || 0;
  const end = Number(query.get('end')) || Number.POSITIVE_INFINITY;
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

  /** The next state: a stone, a pass, the players' agreement or the end. */
  const next = (state: State): State => {
    const { size, board, turn, moves, last } = state;
    const other = turn === PLAYERS[0] ? PLAYERS[1] : PLAYERS[0];
    const over = (winner: string, how: State['ending'], by: State['count']): State => ({
      ...state,
      agreed: how === 'count' ? [...PLAYERS] : [],
      phase: 'over',
      winner,
      ending: how,
      count: by,
      wins: { ...state.wins, [winner]: (state.wins[winner] ?? 0) + 1 },
    });
    if (state.phase === 'score') {
      if (!state.agreed.length) return { ...state, agreed: [PLAYERS[1]] };
      const by = count(board, size, new Set(state.dead));
      return over(PLAYERS[by.black > by.white ? 0 : 1], 'count', by);
    }
    if (moves >= end && query.has('resign')) return over(other, 'resign', null);
    const stone = turn === PLAYERS[0] ? BLACK : WHITE;
    const passed = !!last && 'pass' in last;
    const i = moves >= end ? -1 : botMove(board, size, stone, state.seen, passed, 'easy', rng);
    const played = i < 0 ? null : tryPlay(state, i);
    if (played && !('error' in played)) return played;
    const after: State = {
      ...state,
      turn: other,
      last: { pass: stone },
      passes: state.passes + 1,
      moves: moves + 1,
    };
    if (after.passes < 2) return after;
    return { ...after, phase: 'score', dead: deadStones(board, size, BLACK, rng) };
  };

  const match = async (n: number, wins: Record<string, number>) => {
    const matchId = `demo-${n}`;
    let state = opening(PLAYERS, wins);
    while (state.moves < skip && state.phase === 'play') state = next(state);
    show({ matchId, status: 'playing', view: state });
    await rest(1500);
    while (state.phase !== 'over') {
      await rest(state.phase === 'score' ? 2200 : THINK_MS);
      state = next(state);
      show({ matchId, status: state.phase === 'over' ? 'over' : 'playing', view: state });
    }
    await rest(REST_MS);
    void match(n + 1, state.wins);
  };
  void match(1, { [PLAYERS[0]]: 0, [PLAYERS[1]]: 0 });
  return PLAYERS.map((id, k) => ({
    id,
    name: k ? 'Quân Trắng' : 'Quân Đen',
    bot: true,
  })) as BridgeSeat[];
}
