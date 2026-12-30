import { SoloGame } from '@xomdao/solo';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { fromEndless, goneFor, newRun, step } from './rules.js';

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;

/** Vớt Rác Biển: steer a boat that sucks the trash out of the sea until life comes back. Trip after trip, for ever. */
export class SweepGame extends SoloGame<State, Input, unknown, Event> {
  override readonly tickRate = TICK_RATE;
  readonly inputSchema = Input;
  override readonly saveVersion = 2;

  start(seed: number) {
    return newRun(seed);
  }

  step(state: State, inputs: readonly Input[], emit: (event: Event) => void) {
    step(state, inputs, emit);
  }

  override upgrade(state: unknown, version: number) {
    return version === 1 ? fromEndless(state) : null;
  }

  over() {
    return false;
  }

  /** The kilos taken out of the sea. */
  score(state: State) {
    return Math.min(MAX_SCORE, Math.floor(state.kg));
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
