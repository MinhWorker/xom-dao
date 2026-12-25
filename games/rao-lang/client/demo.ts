/**
 * Matches in the page with no server, for looking at the client. `?demo[=seed]`: computers play
 * every seat, or all but yours with `&play`; `&seats=<n>`, `&skip=<n>` starts n turns in,
 * `&level=<level>`, `&low`.
 */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State } from '../server/game/model.js';
import { RaoLangGame } from '../server/game/RaoLangGame.js';

export interface Push {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: State;
  result?: { seats: { player: string; place: number }[] };
}

export interface Demo {
  me: string;
  seats: BridgeSeat[];
  /** Plays the viewer's move, or throws what the Game refuses it with. */
  send(event: string, payload: object): Promise<void>;
  /** Plays on; `show` settles once a push has been shown. */
  run(show: (push: Push) => Promise<void>): Promise<void>;
}

const NAMES = ['Minh', 'Lan', 'Tuấn', 'Hoa'];
const THINK_MS = 500;
const REST_MS = 6500;

export function demo(query: URLSearchParams): Demo {
  const count = Math.min(4, Math.max(2, Number(query.get('seats')) || 2));
  const ids = NAMES.slice(0, count).map((_, i) => `p${i}`);
  const playing = query.has('play');
  const level = (query.get('level') ?? 'normal') as Options['level'];
  const game = testGame(new RaoLangGame(), ids, {
    options: optionsSchema(manifest).parse({ level }),
    bots: ids,
    seed: Number(query.get('demo')) || 1,
  });
  const state = () => game.state as State;
  const bot = () => {
    const id = state().runners[state().turn]?.id as string;
    const move = game.bot(id);
    if (move) game.send(id, move.event, move.payload as object);
  };
  for (let i = 0; i < Number(query.get('skip')) && !game.result; i++) bot();
  const rest = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
  let moved = () => {};
  return {
    me: playing ? 'p0' : '',
    seats: ids.map((id, i) => ({
      id,
      name: NAMES[i] as string,
      bot: !playing || i > 0,
      frame: null,
      connected: true,
    })),
    async send(event, payload) {
      const refused = game.error('p0', event, payload);
      if (refused) throw new Error(refused);
      game.send('p0', event, payload);
      moved();
    },
    async run(show) {
      for (let n = 1; ; n++) {
        const matchId = `demo-${n}`;
        await show({ matchId, status: 'playing', view: state() });
        while (!game.result) {
          if (playing && state().turn === 0)
            await new Promise<void>((done) => {
              moved = done;
            });
          else {
            await rest(THINK_MS);
            bot();
          }
          const status = game.result ? 'over' : 'playing';
          await show({ matchId, status, view: state() });
        }
        await rest(REST_MS);
        game.newMatch();
      }
    },
  };
}
