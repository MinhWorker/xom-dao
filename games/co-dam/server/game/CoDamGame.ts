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
import { botMove, evaluate } from './bot.js';
import { type Ending, type Options, QUIET_LIMIT, SIZE, type Side, type State } from './model.js';
import { isKing, legalMoves, other, play, positionKey, START, sameMove } from './rules.js';

/** The stat that marks who played Black, which the next Match reads back from `ctx.lastResult`. */
const FIRST = 'first';

/** Who plays Black (moves first): the first seat in a new series; then the loser of the last
 * Match ("Người thua", or after a draw whoever had White) or each in turn ("Lần lượt"). */
export function firstOf(
  ids: readonly [PlayerId, PlayerId],
  { first }: Options,
  last: MatchResult | null,
): PlayerId {
  if (!last) return ids[0];
  const loser = last.seats.find((seat) => seat.place > 1)?.player;
  if (first === 'loser' && loser && ids.includes(loser)) return loser;
  const before = last.stats?.find((stat) => stat.name === FIRST)?.player;
  return ids.find((id) => id !== before) ?? ids[0];
}

/** The side a player plays: players[0] is Black. */
export const sideOf = (state: Pick<State, 'players'>, id: PlayerId): Side =>
  state.players[0] === id ? 'b' : 'w';

const otherOf = (state: Pick<State, 'players'>, id: PlayerId) =>
  state.players[0] === id ? state.players[1] : state.players[0];

/** The side to move. */
export const turnSide = (state: State) => sideOf(state, state.turn);

/** Ends the Match: `winner` null is a draw. Each seat's score is its wins in the series. */
function ended(ctx: GameContext<State, Options>, winner: PlayerId | null) {
  const wins = { ...ctx.state.wins };
  if (winner) wins[winner] = (wins[winner] ?? 0) + 1;
  ctx.stat(ctx.state.players[0], FIRST);
  ctx.finish(
    ctx.players.map((seat) => (!winner || seat.id === winner ? 1 : 2)),
    { scores: ctx.players.map((seat) => wins[seat.id] ?? 0) },
  );
  return wins;
}

const square = z
  .int()
  .min(0)
  .max(SIZE * SIZE - 1);

export class CoDamGame extends Game<State, Options> {
  readonly events = {
    move: z.object({ path: z.array(square).min(2).max(13) }),
    resign: z.object({}),
    draw: z.object({}),
    decline: z.object({}),
  };

  onStart({ players, options, lastResult }: StartContext<Options>): State {
    const ids = players.map((p) => p.id) as [PlayerId, PlayerId];
    const black = firstOf(ids, options, lastResult);
    const white = ids.find((id) => id !== black) as PlayerId;
    return {
      board: START,
      players: [black, white],
      turn: black,
      last: null,
      plies: 0,
      quiet: 0,
      keys: [positionKey(START, 'b')],
      offer: null,
      phase: 'play',
      winner: null,
      ending: null,
      wins: Object.fromEntries(
        ids.map((id) => [id, lastResult?.seats.find((s) => s.player === id)?.score ?? 0]),
      ),
    };
  }

  /** Moves a piece along a path; a side left with no move loses, and repetition or a long
   * quiet stretch draws. */
  onMove(ctx: EventContext<State, { path: number[] }, Options>): State {
    const { state, player, payload, reject } = ctx;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    if (state.turn !== player.id) reject('Chưa tới lượt bạn');
    const side = sideOf(state, player.id);
    const piece = state.board[payload.path[0] ?? 0] ?? '.';
    if (piece === '.' || (piece.toLowerCase() === 'b' ? 'b' : 'w') !== side)
      reject('Đó không phải quân của bạn');
    const chosen = legalMoves(state.board, side).find((m) => sameMove(m, payload));
    if (!chosen) return reject('Nước này không hợp lệ');
    const { board, taken, crowned } = play(state.board, chosen);
    const next = other(side);
    const reset = taken.length > 0 || !isKing(piece);
    const key = positionKey(board, next);
    const keys = reset ? [key] : [...state.keys, key];
    if (taken.length) ctx.stat(player.id, 'capture', taken.length);
    if (crowned) ctx.stat(player.id, 'crown');
    let after: State = {
      ...state,
      board,
      turn: otherOf(state, player.id),
      last: { ...chosen, taken, crowned },
      plies: state.plies + 1,
      quiet: reset ? 0 : state.quiet + 1,
      keys,
      offer: null,
    };
    let ending: Ending | null = null;
    let winner: PlayerId | null = null;
    if (!legalMoves(board, next).length) {
      ending = 'blocked';
      winner = player.id;
    } else if (keys.filter((k) => k === key).length >= 3) ending = 'repetition';
    else if (after.quiet >= QUIET_LIMIT) ending = 'quiet';
    if (ending) after = { ...after, phase: 'over', ending, winner, wins: ended(ctx, winner) };
    return after;
  }

  /** Offers a draw, or takes the one the other player offered. */
  onDraw(ctx: EventContext<State, Record<string, never>, Options>): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    if (state.offer === player.id) reject('Bạn đã cầu hoà rồi');
    if (state.offer) {
      return {
        ...state,
        phase: 'over',
        ending: 'agreement',
        winner: null,
        offer: null,
        wins: ended(ctx, null),
      };
    }
    return { ...state, offer: player.id };
  }

  /** Turns down the other player's draw offer. */
  onDecline({ state, player, reject }: EventContext<State, Record<string, never>, Options>): State {
    if (!state.offer || state.offer === player.id) reject('Không có lời cầu hoà nào');
    return { ...state, offer: null };
  }

  /** Gives the Match to the other player. */
  onResign(ctx: EventContext<State, Record<string, never>, Options>): State {
    const { state, player, reject } = ctx;
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    const winner = otherOf(state, player.id);
    return {
      ...state,
      phase: 'over',
      ending: 'resign',
      winner,
      offer: null,
      wins: ended(ctx, winner),
    };
  }

  /** A player left mid-Match: the one who stays wins. */
  onLeave(ctx: LeaveContext<State, Options>): State {
    const winner = otherOf(ctx.state, ctx.player.id);
    return {
      ...ctx.state,
      phase: 'over',
      ending: 'leave',
      winner,
      offer: null,
      wins: ended(ctx, winner),
    };
  }

  /** The computer answers a draw offer by its reading of the board, then moves. */
  bot({ state, player, rng, options }: BotContext<State, Options>) {
    if (state.phase !== 'play') return null;
    const side = sideOf(state, player.id);
    if (state.offer && state.offer !== player.id) {
      const score = evaluate(state.board, side);
      return {
        event: score < -150 || (Math.abs(score) < 60 && state.plies > 60) ? 'draw' : 'decline',
        payload: {},
      };
    }
    if (state.turn !== player.id) return null;
    const move = botMove(state.board, side, rng, options.level);
    return move && { event: 'move', payload: { path: move.path } };
  }

  /** The computer seems to think: quickly at the start, longer later on. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    if (state.offer) return 900 + Math.floor(rng() * 500);
    return state.plies < 6 ? 450 + Math.floor(rng() * 400) : 650 + Math.floor(rng() * 800);
  }
}
