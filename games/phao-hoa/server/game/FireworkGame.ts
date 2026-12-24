import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { modernize, newRun, step } from './rules.js';

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;

/** Lò Pháo Hoa: one shot a night sets off the sky; what it earns goes into the next. Never ends. */
export class FireworkGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;
  /** 2: drones and their dragon. */
  override readonly saveVersion = 2;

  override upgrade(state: unknown, version: number) {
    return version === 1 ? modernize(state as State) : null;
  }

  start(seed: number) {
    return newRun(seed);
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over() {
    return false;
  }

  /** Every shell set off, over all nights. */
  score(state: State) {
    return Math.min(MAX_SCORE, state.booms);
  }
}
