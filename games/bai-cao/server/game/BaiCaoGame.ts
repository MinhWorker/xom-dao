/**
 * Bài Cào on the server. Each round: the players bet against the dealer (`bet`), three cards
 * each are dealt, everyone turns them over (`reveal`) and the hands are counted against the
 * dealer's. Timers end each part when someone is slow; the computer plays empty seats and the
 * seat of anyone who leaves, so the Match goes on.
 *
 *   bet-over     betting time is up: whoever didn't bet bets the least
 *   reveal-over  time is up: every hand is turned over
 *   next-round   after the count: the next dealer, or the end of the Match
 */
import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type Seat,
  type StartContext,
  shuffle,
} from '@xomdao/sdk';
import { z } from 'zod';
import { compareHands, fullDeck, handOf } from './cards.js';
import {
  BETS,
  DEFAULT_BET,
  type Options,
  type Result,
  type State,
  TIMES,
  type View,
} from './model.js';

type Ctx<Payload = Record<string, never>> = EventContext<State, Payload, Options>;

export class BaiCaoGame extends Game<State, Options, View> {
  readonly events = { bet: z.object({ amount: z.int() }), reveal: z.object({}) };

  /** The first seat deals first; everyone starts at 0 points. */
  onStart(ctx: StartContext<Options>): State {
    const seats = ctx.players.length;
    ctx.setTimer(TIMES.bet, 'bet-over');
    return {
      round: 1,
      rounds: ctx.options.rounds,
      phase: 'bet',
      dealer: 0,
      points: Array(seats).fill(0),
      bets: Array(seats).fill(null),
      hands: Array.from({ length: seats }, () => []),
      revealed: Array(seats).fill(false),
      results: null,
      step: 0,
    };
  }

  /** A player bets against the dealer; once everyone has, the cards are dealt. */
  onBet(ctx: Ctx<{ amount: number }>): State {
    const { state, reject } = ctx;
    const seat = ctx.player.seat;
    if (state.phase !== 'bet') reject('Đã hết lúc đặt cược');
    if (seat === state.dealer) reject('Nhà cái không đặt cược');
    if (state.bets[seat] !== null) reject('Bạn đã đặt cược');
    if (!(BETS as readonly number[]).includes(ctx.payload.amount)) reject('Mức cược không hợp lệ');
    const next = {
      ...state,
      bets: state.bets.map((b, s) => (s === seat ? ctx.payload.amount : b)),
      step: state.step + 1,
    };
    return punters(next).every((s) => next.bets[s] !== null) ? deal(ctx, next) : next;
  }

  /** Betting time is up: whoever didn't bet bets the least, and the cards are dealt. */
  onBetOver(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    if (state.phase !== 'bet') return state;
    return deal(ctx, {
      ...state,
      bets: state.bets.map((b, s) => (s === state.dealer ? null : (b ?? DEFAULT_BET))),
    });
  }

  /** A player turns their cards over; once everyone has, the round is counted. */
  onReveal(ctx: Ctx): State {
    const { state, reject } = ctx;
    const seat = ctx.player.seat;
    if (state.phase !== 'reveal') reject('Chưa chia bài');
    if (state.revealed[seat]) reject('Bạn đã lật bài');
    const next = {
      ...state,
      revealed: state.revealed.map((r, s) => r || s === seat),
      step: state.step + 1,
    };
    return next.revealed.every(Boolean) ? showdown(ctx, next) : next;
  }

  /** Time is up: every hand is turned over and counted. */
  onRevealOver(ctx: GameContext<State, Options>): State {
    return ctx.state.phase === 'reveal' ? showdown(ctx, ctx.state) : ctx.state;
  }

  /** After the count: the next round with the next dealer, or the end of the Match. */
  onNextRound(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    if (state.round >= state.rounds) return finish(ctx, state);
    ctx.setTimer(TIMES.bet, 'bet-over');
    return {
      ...state,
      round: state.round + 1,
      phase: 'bet',
      dealer: (state.dealer + 1) % state.points.length,
      bets: state.bets.map(() => null),
      hands: state.hands.map(() => []),
      revealed: state.revealed.map(() => false),
      results: null,
      step: state.step + 1,
    };
  }

  /** The computer bets 5, 10 or 20 (mostly 10) and turns its cards over. */
  bot({ state, player, rng }: BotContext<State, Options>) {
    const seat = player.seat;
    if (state.phase === 'bet' && seat !== state.dealer && state.bets[seat] === null) {
      const roll = rng();
      return { event: 'bet', payload: { amount: roll < 0.25 ? 5 : roll < 0.8 ? 10 : 20 } };
    }
    if (state.phase === 'reveal' && !state.revealed[seat]) return { event: 'reveal', payload: {} };
    return null;
  }

  /** The computer takes a moment over its bet, and longer to look at its cards. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    return state.phase === 'bet' ? 700 + Math.floor(rng() * 1500) : 1800 + Math.floor(rng() * 2500);
  }

  /** Your own cards, and the others' once turned over (all of them at the count). */
  view({ state }: GameContext<State, Options>, viewer: Seat | null): View {
    return {
      ...state,
      hands: state.hands.map((hand, s) =>
        s === viewer?.seat ||
        state.revealed[s] ||
        state.phase === 'showdown' ||
        state.phase === 'over'
          ? hand
          : hand.length
            ? null
            : [],
      ),
    };
  }
}

/** The players betting against the dealer this round. */
const punters = (state: State) => state.points.map((_, s) => s).filter((s) => s !== state.dealer);

/** Three cards to everyone, from a shuffled deck. */
function deal(ctx: GameContext<State, Options>, state: State): State {
  const deck = shuffle(ctx.rng, fullDeck());
  const hands = state.hands.map(() => deck.splice(0, 3));
  ctx.setTimer(TIMES.reveal, 'reveal-over');
  return {
    ...state,
    phase: 'reveal',
    hands,
    revealed: state.revealed.map(() => false),
    step: state.step + 1,
  };
}

/** Every hand against the dealer's: the stronger wins the bet (twice with Ba Tây). */
function showdown(ctx: GameContext<State, Options>, state: State): State {
  const dealer = handOf(state.hands[state.dealer] ?? []);
  const results: Result[] = [];
  let dealerDelta = 0;
  for (const seat of punters(state)) {
    const hand = handOf(state.hands[seat] ?? []);
    const stake = state.bets[seat] ?? DEFAULT_BET;
    const won = compareHands(hand, dealer) > 0;
    const delta = (won ? 1 : -1) * stake * ((won ? hand : dealer).tay ? 2 : 1);
    results.push({ seat, delta });
    dealerDelta -= delta;
    if (won && hand.tay) ctx.stat(ctx.players[seat]?.id ?? '', 'ba-tay');
  }
  if (dealer.tay) ctx.stat(ctx.players[state.dealer]?.id ?? '', 'ba-tay');
  results.push({ seat: state.dealer, delta: dealerDelta });
  const points = state.points.map((p, s) => p + (results.find((r) => r.seat === s)?.delta ?? 0));
  ctx.setTimer(TIMES.showdown, 'next-round');
  return {
    ...state,
    phase: 'showdown',
    points,
    results,
    revealed: state.revealed.map(() => true),
    step: state.step + 1,
  };
}

/** The Match is over: places by points, level points share a place. */
function finish(ctx: GameContext<State, Options>, state: State): State {
  const { points } = state;
  ctx.finish(
    points.map((p) => 1 + points.filter((q) => q > p).length),
    { scores: points },
  );
  return { ...state, phase: 'over', step: state.step + 1 };
}
