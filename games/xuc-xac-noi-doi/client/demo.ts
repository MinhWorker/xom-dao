/** `?demo[=seed]&seats=<n>&dice=<n>&plain&play&skip=<n>`: a Match in the page with no server,
 * for looking at the client. The computer plays every seat, or all but yours with `play`; `skip` starts
 * n moves in (`skip=call`: when the first claim is about to be called). */
import { BridgeError, type BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { View } from '../server/game/model.js';
import { XucXacNoiDoiGame } from '../server/game/XucXacNoiDoiGame.js';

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
  const all = ['Minh', 'Long', 'Đăng', 'Nam', 'Máy', 'Máy'];
  const names = all.slice(0, Number(query.get('seats')) || 4);
  const ids = names.map((_, i) => `demo-${i}`);
  const game = testGame(new XucXacNoiDoiGame(), ids, {
    options: optionsSchema(manifest).parse({
      dice: Number(query.get('dice')) || 5,
      wild: !query.has('plain'),
    }),
    seed: Number(query.get('demo')) || 1,
    bots: query.has('play') ? ids.slice(1) : ids,
  });
  const step = (id: string) => {
    const move = game.state.phase === 'bid' ? game.bot(id) : null;
    if (move) game.send(id, move.event, move.payload as object);
    else game.fireTimer();
  };
  const turn = () => ids[game.state.turn] as string;
  const skip = query.get('skip');
  for (let i = 0; i < (Number(skip) || 0) && !game.result; i++) step(turn());
  while (skip === 'call' && game.bot(turn())?.event !== 'call') step(turn());
  let timer = 0;
  /** Shows the state, then waits for the computer or the Match's own timer. */
  const go = () => {
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: game.view(ids[0] as string) as View,
    });
    clearTimeout(timer);
    if (game.result) return;
    const id = turn();
    const thinks = game.state.phase === 'bid' && (game.state.turn > 0 || !query.has('play'));
    const ms = thinks ? game.botDelay(id) : (game.timer?.ms ?? 0);
    timer = window.setTimeout(() => {
      if (thinks) step(id);
      else game.fireTimer();
      go();
    }, ms);
  };
  window.setTimeout(go);
  return {
    seats: names.map((name, i) => ({ id: ids[i] as string, name, bot: i > 0 })),
    async send(event, payload) {
      const error = game.error(ids[0] as string, event, payload);
      if (error) throw new BridgeError(error);
      game.send(ids[0] as string, event, payload);
      go();
    },
  };
}
