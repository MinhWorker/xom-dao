/** `?demo[=seed]&seats=<n>&play`: a Match in the page with no server, for looking at the client.
 * The computer plays every seat, or all but yours with `play`. */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { BaiCaoGame } from '../server/game/BaiCaoGame.js';
import type { View } from '../server/game/model.js';

interface Push {
  matchId: string;
  status: 'playing' | 'over';
  view: View;
}

export interface Demo {
  seats: BridgeSeat[];
  send(event: string, payload: object): Promise<void>;
}

export function demo(query: URLSearchParams, show: (push: Push) => void): Demo {
  const seed = Number(query.get('demo')) || 1;
  const names = ['Minh', 'Long', 'Đăng', 'Nam'].slice(0, Number(query.get('seats')) || 4);
  const ids = names.map((_, i) => `demo-${i}`);
  const bots = query.has('play') ? ids.slice(1) : ids;
  const rng = seededRng(seed);
  const game = testGame(new BaiCaoGame(), ids, {
    options: optionsSchema(manifest).parse({ rounds: 5 }),
    seed,
    bots,
  });
  let timer = 0;
  const push = () => {
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: game.view(ids[0] as string) as View,
    });
    const { phase } = game.state;
    if (timer && phase === last) return;
    last = phase;
    clearTimeout(timer);
    if (!game.timer) return;
    timer = window.setTimeout(() => {
      timer = 0;
      game.fireTimer();
      push();
      think();
    }, game.timer.ms);
  };
  let last = '';
  const think = () => {
    for (const id of bots) {
      if (!game.bot(id)) continue;
      const { round, phase } = game.state;
      window.setTimeout(
        () => {
          const move = game.bot(id);
          if (!move || game.state.round !== round || game.state.phase !== phase) return;
          game.send(id, move.event, move.payload as object);
          push();
          if (game.state.phase !== phase) think();
        },
        phase === 'bet' ? 700 + rng() * 1500 : 1800 + rng() * 2500,
      );
    }
  };
  window.setTimeout(() => {
    push();
    think();
  });
  return {
    seats: names.map((name, i) => ({ id: ids[i] as string, name, bot: i > 0 })),
    async send(event, payload) {
      const { phase } = game.state;
      const error = game.error(ids[0] as string, event, payload);
      if (error) return;
      game.send(ids[0] as string, event, payload);
      push();
      if (game.state.phase !== phase) think();
    },
  };
}
