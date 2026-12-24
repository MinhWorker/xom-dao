import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, sum } from './rules.js';

/** Nối Thú Chợ Nổi: pair the animals before the market closes. A run never ends; its score is the coins of every level. */
export class PairGame extends SoloGame<State, Input, unknown, Event> {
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
    return sum(state.coins);
  }

  /** Levels added since the save start unplayed. */
  override resume(state: State) {
    const { stars, coins } = newRun(1);
    state.stars = stars.map((none, i) => state.stars[i] ?? none);
    state.coins = coins.map((none, i) => state.coins[i] ?? none);
  }
}
