import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step } from './rules.js';

/** Bắn Trứng: shoot eggs up into the box as it comes down; three of a kind go. */
export class EggGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;

  override readonly saveVersion = 2;

  /** Version 1 kept one random sequence, `rng`, for everything. */
  override upgrade(state: unknown, version: number): State | null {
    if (version !== 1) return null;
    const { rng, ...rest } = state as Omit<State, 'seed' | 'drawn' | 'fresh'> & { rng: number };
    return { ...rest, seed: rng, drawn: 0, fresh: [...(rest.rows[0] ?? [])] };
  }

  start(seed: number) {
    return newRun(seed);
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over(state: State) {
    return state.over;
  }

  score(state: State) {
    return state.score;
  }

  override stats({ downed }: State) {
    return { eggs: downed };
  }
}
