/** `?demo[=seed]&play&low&fast&skip=<n>&mode=doi&offers=<n>`: a Match in the page with no server, for
 * looking at the client. The computer plays every seat, or all but yours with `play`; `skip` plays that
 * many moves first, and `fast` leaves out the computer's thinking. */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { View } from '../server/game/model.js';
import { TamQuocSatGame } from '../server/game/TamQuocSatGame.js';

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
  const names = ['An', 'Long', 'Đăng', 'Nam'];
  const ids = names.map((_, i) => `demo-${i}`);
  const me = ids[0] as string;
  const bots = query.has('play') ? ids.slice(1) : ids;
  const game = testGame(new TamQuocSatGame(), ids, {
    options: optionsSchema(manifest).parse({
      mode: query.get('mode') ?? 'than-phan',
      offers: Number(query.get('offers')) || 3,
    }),
    seed: Number(query.get('demo')) || 1,
    bots,
  });
  let timer = 0;
  const step = () => {
    clearTimeout(timer);
    if (game.result) return;
    for (const id of bots) {
      const move = game.bot(id);
      if (!move) continue;
      timer = window.setTimeout(
        () => {
          game.send(id, move.event, move.payload as object);
          push();
        },
        query.has('fast') ? 60 : game.botDelay(id),
      );
      return;
    }
    if (game.timer)
      timer = window.setTimeout(() => {
        game.fireTimer();
        push();
      }, game.timer.ms);
  };
  const push = () => {
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: structuredClone(game.view(me) as View),
    });
    step();
  };
  for (let n = Number(query.get('skip')) || 0; n > 0 && !game.result; n--) {
    const id = ids.find((x) => game.bot(x));
    const move = id && game.bot(id);
    if (id && move) game.send(id, move.event, move.payload as object);
    else game.fireTimer();
  }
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
