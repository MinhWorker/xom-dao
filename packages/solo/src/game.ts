/**
 * A one-player Game's rules: a run that advances in fixed ticks and depends on nothing but its
 * seed, its options and the player's inputs.
 *
 *   class DropGame extends SoloGame<State, Input> {
 *     readonly inputSchema = z.object({ x: z.int() });
 *     start(seed) { return { rng: seed, y: 0, points: 0 }; }
 *     step(state, inputs, emit) {                  // changes `state` in place, 60 times a second
 *       for (const { x } of inputs) emit({ kind: 'drop', x });
 *       state.y += 0.1;
 *     }
 *     over(state) { return state.y > 100; }
 *     score(state) { return state.points; }
 *   }
 *   // server/index.ts
 *   export default soloServer(manifest, new DropGame());
 *
 * The browser runs `step` itself, so a tap answers at once, and sends the server what was pressed
 * and when (`SoloRunner` in `@xomdao/solo/client`). The server runs the same ticks with the same
 * inputs and reads the score off its own copy: a client never says what it scored.
 *
 * For both to agree, `step` must be deterministic: randomness from `random(state)`, `sin`/`cos`
 * from `math.ts`, never `Math.random`, `Math.sin` or the clock. The state is plain JSON (no
 * `undefined`, `NaN`, `Infinity`, `Map` or class) of at most about 50 KB. `emit` tells the
 * client what happened, for its effects and sounds; the server drops it.
 *
 * A run is saved by itself: every few seconds, when the player leaves and when the server stops, and
 * goes on from there next time. Its score counts for the player's best each time, so a run may go
 * on for ever (`over` always false). When the state's shape changes, raise `saveVersion` and bring
 * old saves along in `upgrade`.
 *
 * With `daily: true` in its manifest the Game also has a challenge a day: everyone gets one run on
 * the same seed, saved and ranked apart. Draw what should be the same for everyone from
 * `part(seed, n)`, not from one sequence that each player's moves shift.
 *
 * A Game with `maxPlayers: 1` is a solo Game to the whole platform: its Match result is the
 * score, higher is better, and the backend keeps each account's best and ranks by it.
 */
import type { z } from 'zod';

export abstract class SoloGame<State, Input, Options = undefined, Event = never> {
  /** Ticks per second of play. */
  readonly tickRate: number = 60;
  /** The shape of one input. */
  abstract readonly inputSchema: z.ZodType<Input>;

  /** The first state of the run `seed` (a 32-bit whole number) names. */
  abstract start(seed: number, options: Options): State;
  /** One tick, with the inputs made since the last. Changes `state` in place. */
  abstract step(state: State, inputs: readonly Input[], emit: (event: Event) => void): void;
  /** The run has ended: no tick runs after it. */
  abstract over(state: State): boolean;
  /** The points so far: a whole number, higher is better. */
  abstract score(state: State): number;
  /** The version of the state's shape, kept with every save. */
  readonly saveVersion: number = 1;
  /** A save made under an older `saveVersion`, as a state of today; `null` starts a new run. */
  upgrade(_state: unknown, _version: number): State | null {
    return null;
  }
  /**
   * A saved run goes on after `awaySeconds`, on the server only: changes `state` in place, and the
   * client starts from what it leaves. The server gives it 250 ms.
   */
  resume(_state: State, _awaySeconds: number): void {}
  /** Counts to add to the player's stats at the end (`ctx.stat` names); none by default. */
  stats(_state: State): Record<string, number> {
    return {};
  }
}

/** An input and the tick it was made before: `step` number `tick` gets it. */
export type TimedInput<Input> = [tick: number, input: Input];

/** The most ticks one message may carry. */
export const MAX_BATCH_TICKS = 900;
/** The most inputs one message may carry. */
export const MAX_BATCH_INPUTS = 300;

/** What the client sends as the move `play`: the ticks `from`..`to` and what was pressed in them. */
export interface Batch<Input> {
  from: number;
  to: number;
  inputs: TimedInput<Input>[];
}

/** A run as the server keeps it and shows it to its player. */
export interface Run<State> {
  seed: number;
  /** Ticks run so far. */
  tick: number;
  state: State;
}

/**
 * Runs a batch on `run` in place. Ticks and inputs the run already has are skipped, so a batch
 * sent again after a lost answer changes nothing.
 */
export function replay<State, Input, Options, Event>(
  game: SoloGame<State, Input, Options, Event>,
  run: Run<State>,
  { to, inputs }: Pick<Batch<Input>, 'to' | 'inputs'>,
  emit: (event: Event) => void = () => {},
): void {
  let next = inputs.findIndex(([tick]) => tick >= run.tick);
  if (next < 0) next = inputs.length;
  while (run.tick < to && !game.over(run.state)) {
    const now: Input[] = [];
    for (; next < inputs.length && inputs[next]?.[0] === run.tick; next++) {
      now.push((inputs[next] as TimedInput<Input>)[1]);
    }
    game.step(run.state, now, emit);
    run.tick++;
  }
}
