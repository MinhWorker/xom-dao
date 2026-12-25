import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { newRun, step, total } from './rules.js';

/** Sudoku: levels to solve in any order. A run never ends; its score is its stars, by what they are worth. */
export class SudokuGame extends SoloGame<State, Input, unknown, Event> {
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
    return total(state.stars);
  }

  /** Levels added since the save start unsolved. */
  override resume(state: State) {
    const { stars, best } = newRun();
    state.stars = stars.map((none, i) => state.stars[i] ?? none);
    state.best = best.map((none, i) => state.best[i] ?? none);
  }
}
