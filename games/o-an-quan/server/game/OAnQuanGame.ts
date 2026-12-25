import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type LeaveContext,
  type MatchResult,
  type PlayerId,
  type StartContext,
} from '@xomdao/sdk';
import { z } from 'zod';
import { botMove } from './bot.js';
import {
  type Dir,
  type Ending,
  type Options,
  QUIET_LIMIT,
  SQUARES,
  STONES,
  type State,
  type Taken,
} from './model.js';
import { playTime } from './pace.js';
import { cleared, deal, isQuan, leftOn, pointsOf, type Step, sow, startBoard } from './rules.js';

/** The stat that marks who moved first, which the next Match reads back from `ctx.lastResult`. */
const FIRST = 'first';

/** Who moves first: the first seat in a new series; then the loser of the last Match ("Người
 * thua", or after a draw whoever moved second) or each in turn ("Lần lượt"). */
export function firstOf(
  ids: readonly [PlayerId, PlayerId],
  { first }: Pick<Options, 'first'>,
  last: MatchResult | null,
): PlayerId {
  if (!last) return ids[0];
  const loser = last.seats.find((seat) => seat.place > 1)?.player;
  if (first === 'loser' && loser && ids.includes(loser)) return loser;
  const before = last.stats?.find((stat) => stat.name === FIRST)?.player;
  return ids.find((id) => id !== before) ?? ids[0];
}

const sideOf = (state: State, id: PlayerId) => (state.players[0] === id ? 0 : 1);

/** Ends the Match; without a `winner` the points decide. */
function over(
  ctx: GameContext<State, Options>,
  state: State,
  ending: Ending,
  winner?: PlayerId,
): State {
  const [a, b] = state.taken.map(pointsOf) as [number, number];
  const won = winner ?? (a === b ? null : state.players[a > b ? 0 : 1]);
  ctx.stat(state.players[0], FIRST);
  ctx.finish(
    ctx.players.map(({ id }) => (!won || id === won ? 1 : 2)),
    { scores: ctx.players.map(({ id }) => (sideOf(state, id) ? b : a)) },
  );
  return { ...state, phase: 'over', ending, winner: won };
}

/** The Match after the side to move sows `square`: its board, takings and the empty row's new
 * stones, with why it ended if it did. The client plays the player's own move with it too. */
export function afterMove(
  state: State,
  square: number,
  dir: Dir,
): { state: State; steps: Step[]; ending: Ending | null } {
  const side = state.turn;
  const next = side ? 0 : 1;
  const steps: Step[] = [];
  const { board, gain } = sow(state.board, square, dir, state.young, steps);
  const taken = state.taken.map((t) => ({ ...t })) as [Taken, Taken];
  taken[side].dan += gain.dan;
  taken[side].quan += gain.quan;
  const quiet = gain.dan || gain.quan ? 0 : state.quiet + 1;
  const ending = cleared(board) ? 'cleared' : quiet >= QUIET_LIMIT ? 'quiet' : null;
  let dealt: 0 | 1 | null = null;
  if (ending) {
    for (const s of [0, 1] as const) {
      taken[s].dan += leftOn(board, s);
      for (let i = 0; i < 5; i++) board.dan[s * 6 + i] = 0;
    }
  } else if (deal(board, next)) {
    taken[next].dan -= STONES;
    dealt = next;
  }
  return {
    steps,
    ending,
    state: {
      ...state,
      board,
      taken,
      turn: next,
      last: { side, square, dir, dealt, ms: playTime(steps, dealt !== null) },
      turns: state.turns + 1,
      quiet,
    },
  };
}

export class OAnQuanGame extends Game<State, Options> {
  readonly events = {
    sow: z.object({
      square: z
        .int()
        .min(0)
        .max(SQUARES - 1),
      dir: z.union([z.literal(1), z.literal(-1)]),
    }),
    resign: z.object({}),
  };

  onStart({ players, options, lastResult }: StartContext<Options>): State {
    const ids = players.map((p) => p.id) as [PlayerId, PlayerId];
    const first = firstOf(ids, options, lastResult);
    return {
      board: startBoard(),
      players: [first, ids.find((id) => id !== first) as PlayerId],
      taken: [
        { dan: 0, quan: 0 },
        { dan: 0, quan: 0 },
      ],
      turn: 0,
      last: null,
      turns: 0,
      quiet: 0,
      young: options.young === 'taken',
      phase: 'play',
      winner: null,
      ending: null,
    };
  }

  /** Sows a square of the player's own row to one side. */
  onSow(ctx: EventContext<State, { square: number; dir: Dir }, Options>): State {
    const { state, player, payload, reject } = ctx;
    const { square, dir } = payload;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    const side = sideOf(state, player.id);
    if (state.turn !== side) reject('Chưa tới lượt bạn');
    if (isQuan(square)) reject('Không được bốc ô quan');
    if (Math.floor(square / 6) !== side) reject('Ô này không phải của bạn');
    if (!state.board.dan[square]) reject('Ô này hết sỏi rồi');
    const { state: after, ending } = afterMove(state, square, dir);
    const quan = after.taken[side].quan - state.taken[side].quan;
    if (quan) ctx.stat(player.id, 'quan', quan);
    return ending ? over(ctx, after, ending) : after;
  }

  /** Gives the Match to the other player. */
  onResign(ctx: EventContext<State, Record<string, never>, Options>): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    return over(ctx, state, 'resign', state.players[sideOf(state, player.id) ? 0 : 1]);
  }

  /** A player left mid-Match: the one who stays wins. */
  onLeave(ctx: LeaveContext<State, Options>): State {
    const { state, player } = ctx;
    return over(ctx, state, 'leave', state.players[sideOf(state, player.id) ? 0 : 1]);
  }

  bot({ state, player, rng, options }: BotContext<State, Options>) {
    const side = sideOf(state, player.id);
    if (state.phase !== 'play' || state.turn !== side) return null;
    const [mine, theirs] = [state.taken[side], state.taken[side ? 0 : 1]].map((t) =>
      pointsOf(t as Taken),
    ) as [number, number];
    const move = botMove(state.board, side, mine - theirs, state.young, rng, options.level);
    return move && { event: 'sow', payload: move };
  }

  /** The computer waits until the last move has played on screen, then seems to think. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    const think = 500 + Math.floor(rng() * 600);
    return think + (state.last ? state.last.ms : 900);
  }
}
