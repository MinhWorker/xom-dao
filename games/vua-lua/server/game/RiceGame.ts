import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { goneFor, newRun, step } from './rules.js';

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;

/** Vựa Lúa: grow rice, make things of it and fill the village's orders. A run never ends by itself. */
export class RiceGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;

  start(seed: number) {
    return newRun(seed);
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over() {
    return false;
  }

  /** The family's name, over all its generations. */
  score(state: State) {
    return Math.min(MAX_SCORE, Math.floor(state.allFame));
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
