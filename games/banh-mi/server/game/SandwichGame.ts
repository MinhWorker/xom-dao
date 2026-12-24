import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { goneFor, newRun, squeeze, step } from './rules.js';

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;

/** Xe Bánh Mì: find what goes well in a bread and sell it everywhere. A run never ends by itself. */
export class SandwichGame extends SoloGame<State, Input, unknown, Event> {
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

  /** The chain's name: all it ever earned, squeezed, with the recipes and the hearts on top. */
  score(state: State) {
    const hearts = Object.values(state.hearts).reduce((sum, n) => sum + n, 0);
    const name = squeeze(state.all) * 10;
    return Math.min(MAX_SCORE, Math.floor(name) + state.book.length * 100 + hearts * 20);
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
