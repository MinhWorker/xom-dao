import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type LeaveContext,
  type StartContext,
} from '@xomdao/sdk';
import { z } from 'zod';
import { botMove } from './bot.js';
import {
  CELLS,
  EDGES,
  type Ending,
  FENCES,
  type Options,
  type Runner,
  SLOTS,
  type State,
  TURN_LIMIT,
} from './model.js';
import {
  canAct,
  type FenceFault,
  fenceFault,
  isHome,
  legalSteps,
  startOf,
  stepsLeft,
} from './rules.js';

export const FAULTS: Record<FenceFault, string> = {
  'none-left': 'Bạn đã hết rào',
  'no-room': 'Vướng rào khác',
  'shuts-in': 'Phải chừa lối cho mọi người',
};

/** Whose turn it is after `turn`: the next one still here who can do anything. */
function nextTurn(state: State): number {
  const { runners, turn } = state;
  for (let i = 1; i <= runners.length; i++) {
    const at = (turn + i) % runners.length;
    if (!runners[at]?.left && canAct(state, at)) return at;
  }
  return turn;
}

/** Ends the Match: the winner first, then by steps left to the pen; those who left come last. */
function ended(ctx: GameContext<State, Options>, state: State, ending: Ending): State {
  const left = stepsLeft(state);
  const rank = state.runners.map((r, i) => (r.left ? 1000 : (left[i] as number)));
  const places = rank.map((mine) => 1 + rank.filter((other) => other < mine).length);
  const first = state.runners.filter((_, i) => places[i] === 1);
  const winner = first.length === 1 ? (first[0] as Runner).id : null;
  const wins = { ...state.wins };
  if (winner) wins[winner] = (wins[winner] ?? 0) + 1;
  ctx.finish(places, { scores: state.runners.map((r) => wins[r.id] ?? 0) });
  return { ...state, phase: 'over', ending, winner, wins };
}

export class RaoLangGame extends Game<State, Options> {
  readonly events = {
    step: z.object({
      to: z
        .int()
        .min(0)
        .max(CELLS - 1),
    }),
    fence: z.object({
      slot: z
        .int()
        .min(0)
        .max(SLOTS - 1),
    }),
  };

  /** Everyone starts in the middle of their edge; whoever came last in the last Match goes first. */
  onStart({ players, lastResult }: StartContext<Options>): State {
    const edges = EDGES[players.length] as (typeof EDGES)[number];
    const lastPlace = Math.max(0, ...(lastResult?.seats.map((s) => s.place) ?? []));
    const loser = lastResult?.seats.find((s) => s.place === lastPlace)?.player;
    return {
      runners: players.map(({ id }, i) => {
        const edge = edges[i] as Runner['edge'];
        return {
          id,
          edge,
          cell: startOf(edge),
          fences: FENCES[players.length] as number,
          left: false,
        };
      }),
      turn: Math.max(
        0,
        players.findIndex((p) => p.id === loser),
      ),
      fences: [],
      last: null,
      plies: 0,
      phase: 'play',
      winner: null,
      ending: null,
      wins: Object.fromEntries(
        players.map(({ id }) => [id, lastResult?.seats.find((s) => s.player === id)?.score ?? 0]),
      ),
    };
  }

  /** Walks or jumps to a plot; reaching the pen wins. */
  onStep(ctx: EventContext<State, { to: number }, Options>): State {
    const { state, payload, reject } = ctx;
    const by = this.mover(ctx);
    const runner = state.runners[by] as Runner;
    if (!legalSteps(state, by).includes(payload.to)) reject('Không đi tới ô đó được');
    const after: State = {
      ...state,
      runners: state.runners.map((r, i) => (i === by ? { ...r, cell: payload.to } : r)),
      last: { kind: 'step', by, from: runner.cell, to: payload.to },
    };
    if (isHome(payload.to, runner.edge))
      return ended(ctx, { ...after, plies: state.plies + 1 }, 'home');
    return this.passOn(ctx, after);
  }

  /** Builds a fence, which stays for the whole Match. */
  onFence(ctx: EventContext<State, { slot: number }, Options>): State {
    const { state, player, payload, reject } = ctx;
    const by = this.mover(ctx);
    const fault = fenceFault(state, by, payload.slot);
    if (fault) reject(FAULTS[fault]);
    ctx.stat(player.id, 'fence');
    return this.passOn(ctx, {
      ...state,
      runners: state.runners.map((r, i) => (i === by ? { ...r, fences: r.fences - 1 } : r)),
      fences: [...state.fences, { slot: payload.slot, by }],
      last: { kind: 'fence', by, slot: payload.slot },
    });
  }

  /** A leaver's animal goes off the yard and its fences stay; the last one here wins. */
  onLeave(ctx: LeaveContext<State, Options>): State {
    const { state } = ctx;
    const by = state.runners.findIndex((r) => r.id === ctx.player.id);
    const after: State = {
      ...state,
      runners: state.runners.map((r, i) => (i === by ? { ...r, left: true } : r)),
      last: { kind: 'leave', by },
    };
    if (after.runners.filter((r) => !r.left).length < 2) return ended(ctx, after, 'leave');
    return state.turn === by ? { ...after, turn: nextTurn(after) } : after;
  }

  bot({ state, player, rng, options }: BotContext<State, Options>) {
    if (state.phase !== 'play' || state.runners[state.turn]?.id !== player.id) return null;
    const move = botMove(state, rng, options.level);
    return 'to' in move
      ? { event: 'step', payload: { to: move.to } }
      : { event: 'fence', payload: { slot: move.slot } };
  }

  /** The computer seems to think: quickly at the start, longer later on. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    return state.plies < 6 ? 600 + Math.floor(rng() * 400) : 800 + Math.floor(rng() * 700);
  }

  /** The index of who sent the event, refused unless it is their turn. */
  private mover({ state, player, reject }: EventContext<State, unknown, Options>): number {
    if (state.phase !== 'play') reject('Ván đã kết thúc');
    if (state.runners[state.turn]?.id !== player.id) reject('Chưa tới lượt bạn');
    return state.turn;
  }

  private passOn(ctx: GameContext<State, Options>, state: State): State {
    const plies = state.plies + 1;
    if (plies >= TURN_LIMIT * state.runners.length) return ended(ctx, { ...state, plies }, 'limit');
    return { ...state, plies, turn: nextTurn(state) };
  }
}
