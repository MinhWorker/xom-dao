/**
 * Mậu Binh on the server: a Match of several rounds. Everyone arranges their 13 cards at the
 * same time and sends `submit` (their rows, secret from the others) or `cancel` to arrange
 * again. When everyone is done, or time runs out, all rows are shown and scored (scoring.ts).
 * The computer plays empty seats and the seat of anyone who leaves.
 *
 * Timers pace it: `begin` after the deal, `arrange-over` when time is up, then `next-round` (or
 * `finish` after the last round) once the reveal and the scores have been on screen.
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
import { bestRows } from './arrange.js';
import { fullDeck, isArrangementOf, type Rows } from './cards.js';
import {
  DEAL_MS,
  type Options,
  ROUND_OVER_MS,
  type RoundResult,
  revealMs,
  type State,
  type View,
} from './model.js';
import { entryOf, scoreRound } from './scoring.js';

const card = z.int().min(0).max(51);
const submit = z.object({
  rows: z.tuple([z.array(card).length(5), z.array(card).length(5), z.array(card).length(3)]),
});

type Ctx = GameContext<State, Options>;

export class MauBinhGame extends Game<State, Options, View> {
  readonly events = { submit, cancel: z.object({}) };
  /** The rows someone hands in stay hidden until everyone's are shown. */
  override secretEvents = ['submit'];

  onStart(ctx: StartContext<Options>): State {
    const empty: State = {
      round: 0,
      rounds: ctx.options.rounds,
      seconds: ctx.options.seconds,
      phase: 'deal',
      hands: [],
      rows: [],
      points: Array(ctx.players.length).fill(0),
      results: [],
      step: 0,
    };
    return deal({ ...ctx, state: empty } as Ctx, empty);
  }

  /** The deal is over: arrange, against the clock. */
  onBegin(ctx: Ctx): State {
    ctx.setTimer(ctx.options.seconds * 1000, 'arrange-over');
    return { ...ctx.state, phase: 'arrange', step: ctx.state.step + 1 };
  }

  /** "Xong": these rows are final, unless cancelled before everyone is done. */
  onSubmit(ctx: EventContext<State, z.infer<typeof submit>, Options>): State {
    const { state, player, payload, reject } = ctx;
    if (state.phase !== 'arrange') reject('Chưa tới lúc xếp bài');
    const rows = payload.rows as Rows;
    if (!isArrangementOf(rows, state.hands[player.seat] ?? [])) reject('Bài xếp không đúng');
    const next = {
      ...state,
      rows: state.rows.map((r, s) => (s === player.seat ? rows : r)),
      step: state.step + 1,
    };
    return next.rows.every(Boolean) ? reveal(ctx, next) : next;
  }

  /** "Xếp lại": back to arranging, while someone is still arranging. */
  onCancel(ctx: EventContext<State, Record<string, never>, Options>): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'arrange') reject('Đã lật bài');
    if (!state.rows[player.seat]) reject('Bạn chưa xếp xong');
    return {
      ...state,
      rows: state.rows.map((r, s) => (s === player.seat ? null : r)),
      step: state.step + 1,
    };
  }

  /** Time's up: whoever is still arranging gets the computer's rows. */
  onArrangeOver(ctx: Ctx): State {
    return ctx.state.phase === 'arrange' ? reveal(ctx, ctx.state) : ctx.state;
  }

  /** The scores were shown: deal the next round. */
  onNextRound(ctx: Ctx): State {
    return deal(ctx, ctx.state);
  }

  /** The last round's scores were shown: the Match is over. */
  onFinish(ctx: Ctx): State {
    const { points } = ctx.state;
    ctx.finish(
      points.map((p) => 1 + points.filter((q) => q > p).length),
      { scores: points },
    );
    return { ...ctx.state, phase: 'over', step: ctx.state.step + 1 };
  }

  /** The computer arranges its cards as well as it can. */
  bot({ state, player }: BotContext<State, Options>) {
    if (state.phase !== 'arrange' || state.rows[player.seat]) return null;
    return { event: 'submit', payload: { rows: bestRows(state.hands[player.seat] ?? []) } };
  }

  /** The computer seems to take its time over the cards. */
  botDelay({ rng, options }: BotContext<State, Options>) {
    return Math.min(options.seconds * 1000 - 8000, 8000 + Math.floor(rng() * 14000));
  }

  /** Your own cards and rows; of the others only who is done (the results show all rows). */
  view({ state }: GameContext<State, Options>, viewer: Seat | null): View {
    const { hands, rows, ...rest } = state;
    return {
      ...rest,
      hand: viewer ? (hands[viewer.seat] ?? []) : [],
      mine: viewer ? (rows[viewer.seat] ?? null) : null,
      ready: rows.map(Boolean),
    };
  }
}

/** Deals 13 cards to everyone. */
function deal(ctx: Ctx, state: State): State {
  const deck = shuffle(ctx.rng, fullDeck());
  const hands = state.points.map((_, s) => deck.slice(13 * s, 13 * s + 13).sort((a, b) => a - b));
  ctx.setTimer(DEAL_MS, 'begin');
  return {
    ...state,
    round: state.round + 1,
    phase: 'deal',
    hands,
    rows: hands.map(() => null),
    step: state.step + 1,
  };
}

/** Shows every row and scores the round; who hasn't handed rows in gets the computer's. */
function reveal(ctx: Ctx, state: State): State {
  const auto = state.rows.map((r) => !r);
  const rows = state.hands.map((hand, seat) => state.rows[seat] ?? bestRows(hand));
  const entries = rows.map((r) => entryOf(r, false));
  const { duels, points } = scoreRound(entries);
  for (const [seat, e] of entries.entries()) {
    const id = ctx.players[seat]?.id ?? '';
    if (e.special) ctx.stat(id, 'toi-trang');
    if (duels.some((d) => d.scoop !== 0 && (d.scoop > 0 ? d.a : d.b) === seat))
      ctx.stat(id, 'sap-chi');
  }
  const result: RoundResult = {
    rows,
    fouls: entries.map((e) => e.foul),
    auto,
    specials: entries.map((e) => e.special),
    duels,
    points,
  };
  const next: State = {
    ...state,
    phase: 'show',
    rows,
    points: state.points.map((p, s) => p + (points[s] ?? 0)),
    results: [...state.results, result],
    step: state.step + 1,
  };
  if (next.round >= next.rounds) ctx.setTimer(revealMs(result) + 1500, 'finish');
  else ctx.setTimer(revealMs(result) + ROUND_OVER_MS, 'next-round');
  return next;
}
