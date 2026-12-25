/**
 * Xúc Xắc Nói Dối on the server. It rolls and keeps everyone's dice, takes claims in turn, and
 * when one is called shows and counts all dice; whoever was wrong loses a die and starts the next
 * round. The computer plays empty seats, the seat of anyone who leaves and a turn that runs out.
 *
 *   turn-over    a turn's time is up: the computer plays it
 *   next-round   the reveal has been shown: the die is taken, then a new roll or the end
 */
import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type Rng,
  type Seat,
  type StartContext,
} from '@xomdao/sdk';
import { z } from 'zod';
import { decide } from './bot.js';
import {
  type Claim,
  type Options,
  PACE,
  revealMs,
  type State,
  TURN_MS,
  type Verdict,
  type View,
} from './model.js';
import { claimProblem, matching, nextSeat } from './rules.js';

type Ctx<Payload = Record<string, never>> = EventContext<State, Payload, Options>;

const countsOf = (state: State) => state.dice.map((d) => d.length);

const roll = (rng: Rng, n: number) =>
  Array.from({ length: n }, () => 1 + Math.floor(rng() * 6)).sort((a, b) => a - b);

export class XucXacNoiDoiGame extends Game<State, Options, View> {
  readonly events = {
    bid: z.object({ count: z.int().min(1), face: z.int().min(1).max(6) }),
    call: z.object({}),
  };

  onStart(ctx: StartContext<Options>): State {
    ctx.setTimer(PACE.roll + TURN_MS, 'turn-over');
    return {
      round: 1,
      phase: 'bid',
      wild: ctx.options.wild,
      dice: ctx.players.map(() => roll(ctx.rng, ctx.options.dice)),
      turn: Math.floor(ctx.rng() * ctx.players.length),
      bids: [],
      verdict: null,
      out: [],
      step: 0,
    };
  }

  /** A claim above the last one; the turn goes on to the next with dice. */
  onBid(ctx: Ctx<Claim>): State {
    const { state, reject, payload } = ctx;
    this.checkTurn(ctx);
    const problem = claimProblem({ ...state, counts: countsOf(state) }, payload);
    if (problem) reject(problem);
    return claim(ctx, payload);
  }

  /** The last claim is called a lie. */
  onCall(ctx: Ctx): State {
    this.checkTurn(ctx);
    if (!ctx.state.bids.length) ctx.reject('Chưa có ai đoán');
    return call(ctx);
  }

  private checkTurn({ state, player, reject }: Ctx<unknown>) {
    if (state.phase !== 'bid') reject('Đang đếm xúc xắc');
    if (state.turn !== player.seat) reject('Chưa tới lượt bạn');
  }

  onTurnOver(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    if (state.phase !== 'bid') return state;
    const move = think(state, state.turn, ctx.rng);
    return move ? claim(ctx, move) : call(ctx);
  }

  onNextRound(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    const { verdict } = state;
    if (state.phase !== 'reveal' || !verdict) return state;
    const left = countsOf(state).map((n, s) => (s === verdict.loser ? n - 1 : n));
    const out = left[verdict.loser] ? state.out : [...state.out, verdict.loser];
    const alive = left.filter(Boolean).length;
    if (alive < 2)
      return finish(ctx, { ...state, out, dice: state.dice.map((d, s) => (left[s] ? d : [])) });
    ctx.setTimer(PACE.roll + TURN_MS, 'turn-over');
    return {
      ...state,
      round: state.round + 1,
      phase: 'bid',
      dice: left.map((n) => roll(ctx.rng, n)),
      turn: left[verdict.loser] ? verdict.loser : nextSeat(left, verdict.loser),
      bids: [],
      verdict: null,
      out,
      step: state.step + 1,
    };
  }

  bot({ state, player, rng }: BotContext<State, Options>) {
    if (state.phase !== 'bid' || state.turn !== player.seat) return null;
    const move = think(state, player.seat, rng);
    return move ? { event: 'bid', payload: move } : { event: 'call', payload: {} };
  }

  /** The computer waits for the roll, thinks longer over a high claim, and is quick once no person
   * has dice left. */
  botDelay({ state, players, rng }: BotContext<State, Options>) {
    const watched = players.some((p) => !p.bot && !p.left && state.dice[p.seat]?.length);
    const rolling = state.bids.length ? 0 : PACE.roll;
    if (!watched) return rolling + 800 + Math.floor(rng() * 300);
    const total = state.dice.flat().length;
    const doubt = (state.bids.at(-1)?.count ?? 0) / total;
    return rolling + 1300 + Math.floor(rng() * 1100 + doubt * 1800);
  }

  /** Your own dice, and everyone's at the reveal. */
  view({ state }: GameContext<State, Options>, viewer: Seat | null): View {
    const open = state.phase !== 'bid';
    return {
      ...state,
      dice: state.dice.map((dice, s) => (open || s === viewer?.seat ? dice : null)),
      counts: countsOf(state),
    };
  }
}

const think = (state: State, seat: number, rng: Rng) =>
  decide(
    {
      wild: state.wild,
      bids: state.bids,
      seat,
      own: state.dice[seat] ?? [],
      counts: countsOf(state),
    },
    rng,
  );

function claim(ctx: GameContext<State, Options>, { count, face }: Claim): State {
  const { state } = ctx;
  ctx.setTimer(TURN_MS, 'turn-over');
  return {
    ...state,
    bids: [...state.bids, { seat: state.turn, count, face }],
    turn: nextSeat(countsOf(state), state.turn),
    step: state.step + 1,
  };
}

/** Counts the dice against the last claim. */
function call(ctx: GameContext<State, Options>): State {
  const { state } = ctx;
  const bid = state.bids.at(-1);
  if (!bid) return state;
  const total = matching(state.dice.flat(), bid.face, state.wild);
  const honest = total >= bid.count;
  const caller = state.turn;
  const verdict: Verdict = {
    caller,
    bidder: bid.seat,
    total,
    honest,
    loser: honest ? caller : bid.seat,
  };
  if (!honest) ctx.stat(ctx.players[caller]?.id ?? '', 'bat-trung');
  ctx.setTimer(revealMs(total), 'next-round');
  return { ...state, phase: 'reveal', verdict, step: state.step + 1 };
}

/** One player has dice left: places go by who was out last. */
function finish(ctx: GameContext<State, Options>, state: State): State {
  const seats = state.dice.length;
  ctx.finish(
    state.dice.map((_, s) => {
      const order = state.out.indexOf(s);
      return order < 0 ? 1 : seats - order;
    }),
  );
  return { ...state, phase: 'over', step: state.step + 1 };
}
