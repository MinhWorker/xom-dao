import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Dò San Hô: find the urchins and bring every reef back to life. A run never ends; its score is its pearls. */
export class ReefGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;

  start() {
    return newRun();
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over() {
    return false;
  }

  score(state: State) {
    return total(state.pearls);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    const { pearls } = newRun();
    state.pearls = pearls.map((none, i) => state.pearls[i] ?? none);
  }
}
