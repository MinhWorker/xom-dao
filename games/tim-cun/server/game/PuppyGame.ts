import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Tìm Cún Con: push boxes out of the way to the puppy, yard after yard. A run never ends; its score is its bones. */
export class PuppyGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.bones);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    state.bones = newRun().bones.map((none, i) => state.bones[i] ?? none);
  }
}
