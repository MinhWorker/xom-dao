import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total, won } from './rules.js';

/** Tiệm Thuốc Bắc: brew by trial until every recipe of the notebook is found. */
export class HerbGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;

  start() {
    return newRun();
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over(state: State) {
    return won(state);
  }

  score(state: State) {
    return total(state);
  }
}
