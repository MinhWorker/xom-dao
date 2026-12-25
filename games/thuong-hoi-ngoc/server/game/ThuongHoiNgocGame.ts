/**
 * Thương Hội Ngọc on the server: one move a turn (`take`, `hold`, `buy`, or `pass` when nothing
 * else is possible), checked and played by rules.ts. When a turn's time is up the computer plays
 * it, and it plays empty seats and the seat of anyone who leaves.
 */
import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type StartContext,
  shuffle,
} from '@xomdao/sdk';
import { z } from 'zod';
import { choose } from './bot.js';
import { CARDS, GUESTS } from './cards.js';
import {
  bankFor,
  GOLD_COINS,
  guestsFor,
  type Options,
  SHOW_MS,
  STALLS,
  type State,
  type View,
} from './model.js';
import { type Move, noGems, placesOf, play, problem } from './rules.js';

const gems = z.array(z.int().min(0).max(10)).length(6);
const card = z
  .int()
  .min(0)
  .max(CARDS.length - 1);
const events = {
  take: z.object({ gems, back: gems }),
  hold: z.object({ card, back: gems }),
  buy: z.object({ card }),
  pass: z.object({}),
};

type Ctx = GameContext<State, Options>;
type Sent<E extends keyof typeof events> = EventContext<
  State,
  z.infer<(typeof events)[E]>,
  Options
>;

export class ThuongHoiNgocGame extends Game<State, Options, View> {
  readonly events = events;

  onStart(ctx: StartContext<Options>): State {
    const { rng, options, players } = ctx;
    const decks = [0, 1, 2].map((tier) =>
      shuffle(
        rng,
        CARDS.filter((c) => c.tier === tier).map((c) => c.id),
      ),
    );
    const market = decks.map((deck) => deck.splice(0, STALLS));
    const first = Math.floor(rng() * players.length);
    ctx.setTimer(options.seconds * 1000 + SHOW_MS, 'time-up');
    return {
      step: 0,
      target: options.target,
      seconds: options.seconds,
      phase: 'play',
      first,
      turn: first,
      last: false,
      bank: [...Array(5).fill(bankFor(players.length)), GOLD_COINS],
      market,
      decks,
      guests: shuffle(
        rng,
        GUESTS.map((g) => g.id),
      ).slice(0, guestsFor(players.length)),
      shops: players.map(() => ({ gems: noGems(), cards: [], held: [], guests: [], points: 0 })),
      deed: null,
      passes: 0,
    };
  }

  onTake(ctx: Sent<'take'>) {
    return this.turn(ctx, { event: 'take', payload: ctx.payload });
  }
  onHold(ctx: Sent<'hold'>) {
    return this.turn(ctx, { event: 'hold', payload: ctx.payload });
  }
  onBuy(ctx: Sent<'buy'>) {
    return this.turn(ctx, { event: 'buy', payload: ctx.payload });
  }
  onPass(ctx: Sent<'pass'>) {
    return this.turn(ctx, { event: 'pass', payload: {} });
  }

  /** Time is up: the computer plays this turn. */
  onTimeUp(ctx: Ctx): State {
    const next = advance(ctx, play(ctx.state, choose(ctx.state, 'normal', ctx.rng)));
    return next.deed ? { ...next, deed: { ...next.deed, late: true } } : next;
  }

  private turn(ctx: EventContext<State, unknown, Options>, move: Move): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    if (player.seat !== state.turn) reject('Chưa tới lượt bạn');
    const wrong = problem(state, move);
    if (wrong) reject(wrong);
    return advance(ctx, play(state, move));
  }

  bot({ state, player, options, rng }: BotContext<State, Options>) {
    if (state.phase !== 'play' || player.seat !== state.turn) return null;
    return choose(state, options.level, rng);
  }

  /** Long enough to see what the one before did. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    return (state.deed?.did === 'buy' ? 2100 : 1500) + Math.floor(rng() * 700);
  }

  view({ state }: Ctx): View {
    return { ...state, decks: state.decks.map((deck) => deck.length) };
  }
}

/** Passes the turn on, or ends the Match once the last round is played out or nobody can move. */
function advance(ctx: Ctx, state: State): State {
  const seat = state.turn;
  const turn = (seat + 1) % state.shops.length;
  const last = state.last || (state.shops[seat]?.points ?? 0) >= state.target;
  const passes = state.deed?.did === 'pass' ? state.passes + 1 : 0;
  const next: State = { ...state, step: state.step + 1, last, passes };
  if (state.deed?.did === 'buy' && state.deed.guests.length)
    ctx.stat(ctx.players[seat]?.id ?? '', 'khach-quy', state.deed.guests.length);
  if ((last && turn === state.first) || passes === state.shops.length) {
    ctx.clearTimer();
    ctx.finish(placesOf(state.shops), { scores: state.shops.map((s) => s.points) });
    return { ...next, phase: 'over' };
  }
  ctx.setTimer(ctx.options.seconds * 1000 + SHOW_MS, 'time-up');
  return { ...next, turn };
}
