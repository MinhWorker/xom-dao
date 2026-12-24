import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Bãi Giữ Xe: empty each lot in the order its customers want. A run never ends; its score is its helmets. */
export class ParkingGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.helmets);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    state.helmets = newRun().helmets.map((none, i) => state.helmets[i] ?? none);
  }
}
