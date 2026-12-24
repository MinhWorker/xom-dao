import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Trâu Về Chuồng: swipe the herd home, field after field. A run never ends; its score is its bells. */
export class HerdGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.bells);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    state.bells = newRun().bells.map((none, i) => state.bells[i] ?? none);
  }
}
