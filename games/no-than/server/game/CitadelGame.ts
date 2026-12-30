import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { goneFor, newRun, scoreOf, step } from './rules.js';

/**
 * Nỏ Thần: build by day, hold the city of Cổ Loa by night with a bow that the player aims. A run never ends; its
 * score is 100 for each night held in a row, and how much of the next one was cleared.
 */
export class CitadelGame extends SoloGame<State, Input, unknown, Event> {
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

  score(state: State) {
    return scoreOf(state);
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
