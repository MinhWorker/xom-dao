/** `?demo[=seed]`: two computers play Match after Match in the page, for looking at the client
 * with no server. */
import type { BridgeSeat } from '@xomdao/bridge';
import { botMove } from '../server/game/bot.js';
import type { State } from '../server/game/model.js';
import { legalMoves, play, START } from '../server/game/rules.js';
import { dice } from './art.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view?: State;
}

const THINK_MS = 420;
const REST_MS = 6000;

/** Starts the play; `show` settles once a push has been shown. Returns who sits at the table. */
export function demo(seed: number, show: (push: Push) => Promise<void>): BridgeSeat[] {
  const rng = dice(seed);
  const players: State['players'] = ['demo-b', 'demo-w'];
  const wins: Record<string, number> = { 'demo-b': 0, 'demo-w': 0 };
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

  const match = async (n: number) => {
    const matchId = `demo-${n}`;
    let state: State = {
      board: START,
      players,
      turn: players[0],
      last: null,
      plies: 0,
      quiet: 0,
      keys: [],
      offer: null,
      phase: 'play',
      winner: null,
      ending: null,
      wins: { ...wins },
    };
    await show({ matchId, status: 'playing', view: state });
    while (state.phase === 'play') {
      await rest(THINK_MS);
      const side = state.turn === players[0] ? 'b' : 'w';
      const move = botMove(state.board, side, rng, side === 'b' ? 'normal' : 'easy');
      if (!move) break;
      const { board, taken, crowned } = play(state.board, move);
      const next = side === 'b' ? 'w' : 'b';
      const over = !legalMoves(board, next).length || state.plies > 160;
      const winner = over && state.plies <= 160 ? state.turn : null;
      if (winner) wins[winner] = (wins[winner] ?? 0) + 1;
      state = {
        ...state,
        board,
        turn: side === 'b' ? players[1] : players[0],
        plies: state.plies + 1,
        last: { ...move, taken, crowned },
        phase: over ? 'over' : 'play',
        winner,
        ending: over ? (winner ? 'blocked' : 'quiet') : null,
        wins: { ...wins },
      };
      await show({ matchId, status: 'playing', view: state });
    }
    await rest(REST_MS);
    void match(n + 1);
  };
  void match(1);
  return players.map((id, i) => ({
    id,
    name: i ? 'Trắng' : 'Đen',
    bot: true,
    frame: null,
    connected: true,
  }));
}
