/** `?demo[=seed]&seats=<n>&skip=<n>&play&watch&low`: a Match in the page with no server, for looking at
 * the client, `skip` turns in. The computer plays every seat, or all but yours with `play`; with
 * `watch` you have no seat. */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { choose } from '../server/game/bot.js';
import type { View } from '../server/game/model.js';
import { ThuongHoiNgocGame } from '../server/game/ThuongHoiNgocGame.js';

export interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: View;
}

export interface Demo {
  seats: BridgeSeat[];
  send(event: string, payload: object): Promise<void>;
}

export function demo(query: URLSearchParams, show: (push: Push) => void): Demo {
  const names = ['Minh', 'Long', 'Đăng', 'Nam'].slice(0, Number(query.get('seats')) || 4);
  const ids = names.map((_, i) => `demo-${i}`);
  const me = ids[0] as string;
  const seed = Number(query.get('demo')) || 1;
  const rng = seededRng(seed);
  const game = testGame(new ThuongHoiNgocGame(), ids, {
    options: optionsSchema(manifest).parse({ target: Number(query.get('target')) || 15 }),
    seed,
  });
  const turn = () => {
    const { event, payload } = choose(game.state, 'hard', rng);
    game.send(ids[game.state.turn] as string, event, payload);
  };
  for (let i = Number(query.get('skip')) || 0; i > 0 && !game.result; i--) turn();
  if (query.has('play')) while (game.state.turn && !game.result) turn();
  const push = () => {
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: game.view(me) as View,
    });
    if (game.result || (query.has('play') && game.state.turn === 0)) return;
    window.setTimeout(
      () => {
        turn();
        push();
      },
      Number(query.get('pace')) || 1800,
    );
  };
  window.setTimeout(push);
  return {
    seats: names.map((name, i) => ({ id: ids[i] as string, name, bot: i > 0 })),
    async send(event, payload) {
      const error = game.error(me, event, payload);
      if (error) throw new Error(error);
      game.send(me, event, payload);
      push();
    },
  };
}
