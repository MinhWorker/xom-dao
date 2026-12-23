import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step } from './rules.js';

/** Bắn Trứng: shoot eggs up into the box as it comes down; three of a kind go. */
export class EggGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;

  start(seed: number) {
    return newRun(seed);
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  over(state: State) {
    return state.over;
  }

  score(state: State) {
    return state.score;
  }

  override stats({ downed }: State) {
    return { eggs: downed };
  }
}
