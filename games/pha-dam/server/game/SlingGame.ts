import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Phá Đám Cưới Chuột: a sling, some fruit and the rats' wedding castle, level after level. A run never ends; its score is its seals. */
export class SlingGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.seals);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    const none = newRun();
    state.seals = none.seals.map((bits, i) => state.seals[i] ?? bits);
    state.lost = none.lost.map((times, i) => state.lost[i] ?? times);
  }
}
