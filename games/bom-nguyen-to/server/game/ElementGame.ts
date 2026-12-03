import {
  type InitContext,
  type InputContext,
  type RealtimeBotContext,
  type RealtimeContext,
  RealtimeGame,
  type RealtimeOutcome,
} from '@xomdao/sdk';
import {
  burn,
  cool,
  copyState,
  dash,
  newArena,
  pickUp,
  placeBomb,
  placesOf,
  shrink,
  sides,
  useSkill,
  walk,
} from './arena.js';
import { botInput } from './bot.js';
import {
  endOf,
  fightAt,
  type Input,
  inputSchema,
  type Options,
  PICK_TICKS,
  type Player,
  SNAPSHOT_RATE,
  type State,
  TICK_RATE,
} from './model.js';

export class ElementGame extends RealtimeGame<State, Input, Options> {
  readonly tickRate = TICK_RATE;
  readonly snapshotRate = SNAPSHOT_RATE;
  readonly inputSchema = inputSchema;

  init({ players, options, rng }: InitContext<Options>): State {
    return newArena(players.length, options.mode === 'teams' && players.length > 1, rng);
  }

  /** In the pick: an element and ready. In the fight: the direction held, a bomb, the skill, a dash. */
  input(ctx: InputContext<State, Input, Options>): State {
    const { player, input, tick } = ctx;
    const me = ctx.state.players[player.seat];
    if (!me) return ctx.state;
    if (ctx.state.phase === 'pick') {
      if (!input.pick && !input.ready) return ctx.state;
      const state = copyState(ctx.state);
      const mine = state.players[player.seat] as Player;
      if (input.pick && !mine.ready) mine.element = input.pick;
      if (input.ready) mine.ready = true;
      return state;
    }
    if (tick < fightAt(ctx.state) || me.out !== null) return ctx.state;
    const state = copyState(ctx.state);
    const mine = state.players[player.seat] as Player;
    if (input.skill) useSkill(state, mine, tick);
    if (input.bomb) placeBomb(state, mine);
    mine.move = input.move;
    if (input.move !== 'none') mine.facing = input.move;
    if (input.dash) dash(mine);
    return state;
  }

  tick(ctx: RealtimeContext<State, Options>): State {
    const { tick, rng } = ctx;
    if (ctx.state.phase === 'pick') {
      const all = ctx.state.players.every((p) => p.ready);
      if (!all && tick + 1 < PICK_TICKS) return ctx.state;
      const state = copyState(ctx.state);
      state.phase = 'fight';
      state.startAt = tick + 1;
      for (const p of state.players) p.ready = true;
      return state;
    }
    if (tick < fightAt(ctx.state)) return ctx.state;
    const state = copyState(ctx.state);
    for (const p of state.players) {
      if (p.out !== null) continue;
      walk(state, p);
      pickUp(state, p);
      cool(p);
    }
    burn(state, tick + 1, rng);
    shrink(state, tick + 1);
    return state;
  }

  /** Ends when one side (or none) is left, when a lone player is out, or when the time is up. */
  result(ctx: RealtimeContext<State, Options>): RealtimeOutcome | null {
    const { state, tick } = ctx;
    if (state.phase === 'pick') return null;
    const all = [...sides(state).values()];
    const standing = all.filter((s) => s.standing).length;
    const over = all.length > 1 ? standing <= 1 : standing === 0;
    if (!over && tick < endOf(state)) return null;
    return { places: placesOf(state), scores: state.players.map((p) => p.hp) };
  }

  bot(ctx: RealtimeBotContext<State, Options>): Input | null {
    return botInput(ctx);
  }
}
