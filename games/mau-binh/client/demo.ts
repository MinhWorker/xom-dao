/** `?demo[=seed]&seats=<n>&play&low`: a Match in the page with no server, for looking at the
 * client. The computer plays every seat, or all but yours with `play`. */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { bestRows } from '../server/game/arrange.js';
import { MauBinhGame } from '../server/game/MauBinhGame.js';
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
  const names = ['Minh', 'Long', 'Đăng', 'Nam'].slice(0, Number(query.get('seats')) || 4);
  const ids = names.map((_, i) => `demo-${i}`);
  const me = ids[0] as string;
  const seed = Number(query.get('demo')) || 1;
  const rng = seededRng(seed);
  const game = testGame(new MauBinhGame(), ids, {
    options: optionsSchema(manifest).parse({ rounds: 3 }),
    seed,
    bots: query.has('play') ? ids.slice(1) : ids,
  });
  let timer = 0;
  let last = '';
  const push = () => {
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: game.view(me) as View,
    });
    const { phase, round } = game.state;
    if (last === `${round} ${phase}`) return;
    last = `${round} ${phase}`;
    clearTimeout(timer);
    if (phase === 'arrange') arrange(round);
    if (!game.timer) return;
    timer = window.setTimeout(() => {
      game.fireTimer();
      push();
    }, game.timer.ms);
  };
  /** Every computer hands in its rows in a while of its own. */
  const arrange = (round: number) => {
    for (const [seat, id] of ids.entries()) {
      if (seat === 0 && query.has('play')) continue;
      window.setTimeout(
        () => {
          if (game.state.round !== round || game.state.phase !== 'arrange') return;
          game.send(id, 'submit', { rows: bestRows(game.state.hands[seat] ?? []) });
          push();
        },
        1500 + rng() * 4500,
      );
    }
  };
  window.setTimeout(push);
  return {
    seats: names.map((name, i) => ({ id: ids[i] as string, name, bot: i > 0 })),
    async send(event, payload) {
      if (game.error(me, event, payload)) return;
      game.send(me, event, payload);
      push();
    },
  };
}
