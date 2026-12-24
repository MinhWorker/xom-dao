import {
  type EventContext,
  Game,
  type GameContext,
  type GameManifest,
  type GameSave,
  type GameServer,
  isSolo,
  type StartContext,
} from '@xomdao/sdk';
import { z } from 'zod';
import {
  type Batch,
  MAX_BATCH_INPUTS,
  MAX_BATCH_TICKS,
  type Run,
  replay,
  type SoloGame,
} from './game.js';

/** What is kept of a run between plays. */
interface Saved<State> extends Run<State> {
  version: number;
}

/** A `SoloGame` as the Turn-based game the server hosts: its moves are batches of play. */
class SoloMatch<State, Input, Options, Event> extends Game<Run<State>, Options> {
  readonly events: Record<string, z.ZodType>;

  constructor(private readonly solo: SoloGame<State, Input, Options, Event>) {
    super();
    const tick = z.int().min(0);
    this.events = {
      play: z
        .object({
          from: tick,
          to: tick,
          inputs: z.array(z.tuple([tick, solo.inputSchema])).max(MAX_BATCH_INPUTS),
        })
        .refine((b) => b.to >= b.from && b.to - b.from <= MAX_BATCH_TICKS)
        .refine((b) => b.inputs.every(([t], i) => t >= (b.inputs[i - 1]?.[0] ?? b.from))),
      quit: z.object({}),
    };
  }

  onStart(ctx: StartContext<Options>): Run<State> {
    const saved = ctx.save && this.open(ctx.save.data as Saved<State>);
    if (saved && ctx.save) {
      this.solo.resume(saved.state, Math.max(0, ctx.save.awayMs) / 1000);
      return saved;
    }
    const seed = ctx.seed ?? Math.floor(ctx.rng() * 0x1_0000_0000);
    return { seed, tick: 0, state: this.solo.start(seed, ctx.options) };
  }

  onPlay(ctx: EventContext<Run<State>, Batch<Input>, Options>): Run<State> {
    if (ctx.payload.from > ctx.state.tick) ctx.reject('Thiếu một đoạn của lượt chơi');
    const run = structuredClone(ctx.state);
    replay(this.solo, run, ctx.payload);
    if (this.solo.over(run.state)) this.settle(ctx, run);
    return run;
  }

  /** The player ends the run early: it counts as far as it got. */
  onQuit(ctx: EventContext<Run<State>, Record<string, never>, Options>): Run<State> {
    this.settle(ctx, ctx.state);
    return ctx.state;
  }

  save({ state }: GameContext<Run<State>, Options>): GameSave {
    const data: Saved<State> = { ...state, version: this.solo.saveVersion };
    return { data, score: this.solo.score(state.state) };
  }

  private open({ version, seed, tick, state }: Saved<State>): Run<State> | null {
    const now = version === this.solo.saveVersion ? state : this.solo.upgrade(state, version);
    return now && !this.solo.over(now) ? { seed, tick, state: structuredClone(now) } : null;
  }

  private settle(ctx: GameContext<Run<State>, Options>, { state }: Run<State>) {
    const player = ctx.players[0];
    if (!player) return;
    for (const [name, amount] of Object.entries(this.solo.stats(state))) {
      if (amount > 0) ctx.stat(player.id, name, amount);
    }
    ctx.finish([1], { scores: [this.solo.score(state)] });
  }
}

/** The Game server of a one-player Game: `export default soloServer(manifest, new MyGame())`. */
export function soloServer<State, Input, Options, Event>(
  manifest: GameManifest,
  solo: SoloGame<State, Input, Options, Event>,
): GameServer<Run<State>, Options> {
  if (!isSolo(manifest)) throw new Error(`${manifest.id}: a solo Game needs maxPlayers: 1`);
  return { manifest, game: new SoloMatch(solo) };
}
