import {
  type InitContext,
  type InputContext,
  type RealtimeBotContext,
  type RealtimeContext,
  RealtimeGame,
  type RealtimeOutcome,
} from '@xomdao/sdk';
import { botInput } from './bot.js';
import {
  COUNTDOWN_TICKS,
  type Input,
  inputSchema,
  type Options,
  SNAPSHOT_RATE,
  type State,
  TICK_RATE,
} from './model.js';
import { cast, copyState, newPond, placesOf, pull, step } from './pond.js';

export class FishingGame extends RealtimeGame<State, Input, Options> {
  readonly tickRate = TICK_RATE;
  readonly snapshotRate = SNAPSHOT_RATE;
  readonly inputSchema = inputSchema;

  init({ players, options, rng }: InitContext<Options>): State {
    return newPond(players.length, options.seconds, rng);
  }

  /** A cast or a pull; casting waits for the countdown and stops when the time is up. */
  input(ctx: InputContext<State, Input, Options>): State {
    const { input, player, tick, state } = ctx;
    const open = tick >= COUNTDOWN_TICKS && tick < COUNTDOWN_TICKS + state.length;
    if (!open && input.act === 'cast') return state;
    const next = copyState(state);
    if (input.act === 'cast') cast(next, player.seat, input.x, input.z);
    else pull(next, player.seat);
    return next;
  }

  tick(ctx: RealtimeContext<State, Options>): State {
    const next = copyState(ctx.state);
    const end = COUNTDOWN_TICKS + next.length;
    step(next, ctx.tick, ctx.rng, ctx.tick >= COUNTDOWN_TICKS && ctx.tick < end);
    return next;
  }

  /** When the time is up and every line is in: places by points. */
  result(ctx: RealtimeContext<State, Options>): RealtimeOutcome | null {
    const { state, tick, players } = ctx;
    const end = COUNTDOWN_TICKS + state.length;
    if (tick < end) return null;
    if (tick < end + 40 && state.lines.some((l) => l.phase === 'reel')) return null;
    const stats = state.lines
      .filter((l) => l.bag.gold > 0)
      .map((l) => ({
        player: players[l.seat]?.id ?? '',
        name: 'ca-chep-vang',
        amount: l.bag.gold,
      }));
    return {
      places: placesOf(state),
      scores: state.lines.map((l) => l.points),
      ...(stats.length ? { stats } : {}),
    };
  }

  bot(ctx: RealtimeBotContext<State, Options>): Input | null {
    if (ctx.tick < COUNTDOWN_TICKS) return null;
    return botInput(ctx);
  }
}
