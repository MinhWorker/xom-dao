import { SoloGame } from '@xomdao/solo';
import { scoreOf } from './economy.js';
import { type Event, Input, type State } from './model.js';
import { goneFor, newRun, step } from './rules.js';

/** Đào Xuyên Đảo: dig, sell, dig deeper, through the core and out on the next island. It never ends by itself. */
export class DigGame extends SoloGame<State, Input, unknown, Event> {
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

  /** Metres dug, over all islands. */
  score(state: State) {
    return scoreOf(state);
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
