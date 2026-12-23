import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Gạch Bông: lay every floor by the numbers at its edges. A run never ends; its score is its flowers. */
export class TileGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.stars);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    const { stars } = newRun();
    state.stars = stars.map((none, i) => state.stars[i] ?? none);
  }
}
