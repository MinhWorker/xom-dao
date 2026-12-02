/**
 * Cá Ngựa with one die for 2–4 seats. A seat whose person left is played by the computer
 * (`bot`), so no seat drops out and there is no `onLeave`.
 */
import {
  type BotContext,
  type EventContext,
  Game,
  type GameContext,
  type StartContext,
} from '@xomdao/sdk';
import { z } from 'zod';
import { chooseMove } from './bot.js';
import {
  applyMove,
  finishedCount,
  HORSES,
  type Last,
  legalMoves,
  type Options,
  progress,
  STABLE,
  type State,
  TURN_MS,
} from './model.js';

/** Roughly how long the clients take to show `last`, so clocks and the computer wait for it. */
export function showMs(last: Last | null) {
  if (!last) return 1500;
  if (last.kind === 'roll') return last.stuck ? 2000 : 1100;
  let ms = 500 + last.path.length * 260;
  if (last.from === STABLE) ms += 400;
  if (last.kick) ms += 1300;
  if (last.finish) ms += 1100;
  return ms;
}

/** Seats' places: in ranked order, or the winner first and the rest by how far they came. */
function places(state: State, ranked: boolean) {
  const seats = state.horses.map((_, s) => s);
  if (ranked) return seats.map((s) => state.rankings.indexOf(s) + 1);
  const winner = state.rankings[0] ?? -1;
  const rest = seats.filter((s) => s !== winner);
  const far = (s: number) => progress(state.horses[s] ?? []);
  return seats.map((s) => (s === winner ? 1 : 2 + rest.filter((o) => far(o) > far(s)).length));
}

export class CaNguaGame extends Game<State, Options> {
  readonly events = {
    roll: z.object({}),
    move: z.object({
      horse: z
        .int()
        .min(0)
        .max(HORSES - 1),
    }),
  };

  onStart({ players, rng, setTimer }: StartContext<Options>): State {
    const n = players.length;
    const last = null;
    const clock = TURN_MS + showMs(last);
    setTimer(clock, 'timeout');
    return {
      players: players.map((p) => p.id),
      colors: n === 2 ? [0, 2] : players.map((_, i) => i),
      horses: players.map(() => Array.from({ length: HORSES }, () => STABLE)),
      turn: Math.floor(rng() * n),
      phase: 'roll',
      dice: null,
      last,
      step: 0,
      rankings: [],
      winner: null,
      clock,
    };
  }

  onRoll(ctx: EventContext<State, Record<string, never>, Options>): State {
    this.check(ctx, 'roll');
    return this.roll(ctx);
  }

  onMove(ctx: EventContext<State, { horse: number }, Options>): State {
    this.check(ctx, 'move');
    const move = legalMoves(ctx.state, ctx.state.turn, ctx.state.dice ?? 0).find(
      (m) => m.horse === ctx.payload.horse,
    );
    if (!move) ctx.reject('Ngựa này không đi được');
    return this.move(ctx, move.horse);
  }

  /** The clock ran out: the computer rolls or moves for the player. */
  onTimeout(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    if (state.phase === 'roll') return this.roll(ctx);
    if (state.phase !== 'move') return state;
    const move = chooseMove(state, state.turn, state.dice ?? 0);
    return move ? this.move(ctx, move.horse) : state;
  }

  bot({ state, player }: BotContext<State, Options>) {
    if (state.phase === 'over' || state.turn !== player.seat) return null;
    if (state.phase === 'roll') return { event: 'roll', payload: {} };
    const move = chooseMove(state, state.turn, state.dice ?? 0);
    return move ? { event: 'move', payload: { horse: move.horse } } : null;
  }

  /** Waits for the last roll or move to play out on screen, plus a moment to think. */
  botDelay({ state, rng }: BotContext<State, Options>) {
    return showMs(state.last) + 250 + Math.floor(rng() * 350);
  }

  private check(ctx: EventContext<State, unknown, Options>, phase: 'roll' | 'move') {
    const { state, player, reject } = ctx;
    if (state.phase === 'over') reject('Ván đã kết thúc');
    if (state.turn !== player.seat) reject('Chưa tới lượt bạn');
    if (state.phase !== phase)
      reject(phase === 'roll' ? 'Hãy chọn ngựa để đi' : 'Hãy gieo xúc xắc trước');
  }

  private roll(ctx: GameContext<State, Options>): State {
    const { state } = ctx;
    const value = 1 + Math.floor(ctx.rng() * 6);
    const stuck = legalMoves(state, state.turn, value).length === 0;
    const rolled: State = {
      ...state,
      dice: value,
      phase: 'move',
      last: { kind: 'roll', seat: state.turn, value, stuck },
      step: state.step + 1,
    };
    if (stuck) return this.pass(ctx, rolled, value === 6);
    return this.clocked(ctx, rolled);
  }

  private move(ctx: GameContext<State, Options>, horse: number): State {
    const { state, options } = ctx;
    const seat = state.turn;
    const move = legalMoves(state, seat, state.dice ?? 0).find((m) => m.horse === horse);
    if (!move) return state;
    const players = ctx.players;
    const mover = players[seat];
    if (move.kick && mover) ctx.stat(mover.id, 'kick');
    const horses = applyMove(state.horses, seat, move);
    const done = finishedCount(horses[seat] ?? []) === HORSES;
    const rankings = done ? [...state.rankings, seat] : state.rankings;
    const next: State = {
      ...state,
      horses,
      rankings,
      last: { kind: 'move', seat, ...move },
      step: state.step + 1,
    };
    const ranked = options.mode === 'ranked';
    const left = players.filter((p) => !rankings.includes(p.seat));
    if (done && (!ranked || left.length <= 1)) {
      const final = { ...next, rankings: [...rankings, ...left.map((p) => p.seat)] };
      const over: State = {
        ...final,
        phase: 'over',
        dice: null,
        winner: final.rankings[0] ?? seat,
        clock: 0,
      };
      ctx.clearTimer();
      ctx.finish(places(over, ranked), {
        scores: over.horses.map((team) => finishedCount(team)),
      });
      return over;
    }
    return this.pass(ctx, next, state.dice === 6 && !done);
  }

  /** Hands the die to the next seat still racing, or back to the same one after a 6. */
  private pass(ctx: GameContext<State, Options>, state: State, again: boolean): State {
    const n = state.horses.length;
    let turn = state.turn;
    if (!again || state.rankings.includes(turn)) {
      do turn = (turn + 1) % n;
      while (state.rankings.includes(turn));
    }
    return this.clocked(ctx, { ...state, turn, phase: 'roll', dice: null });
  }

  private clocked(ctx: GameContext<State, Options>, state: State): State {
    const clock = TURN_MS + showMs(state.last);
    ctx.setTimer(clock, 'timeout');
    return { ...state, clock };
  }
}
