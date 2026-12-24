import { SoloGame } from '@xomdao/solo';
import { scoreOf } from './economy.js';
import { type Event, Input, type State } from './model.js';
import { goneFor, newRun, step } from './rules.js';

/** Đào Xuyên Đảo: dig, sell, dig deeper, through the core and out on the next island. It never ends by itself. */
export class DigGame extends SoloGame<State, Input, unknown, Event> {
  readonly inputSchema = Input;
  override readonly saveVersion = 2;

  /** 1: before there were beasts. */
  override upgrade(old: unknown, version: number): State | null {
    if (version !== 1) return null;
    const state = old as State;
    const { dive } = state;
    return { ...state, slain: newRun(0).slain, dive: dive && { ...dive, beasts: [] } };
  }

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
