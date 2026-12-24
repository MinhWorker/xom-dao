import { SoloGame } from '@xomdao/solo';
import { NODE_IDS } from './content.js';
import { type Event, Input, type State, TICK_RATE } from './model.js';
import { goneFor, newRun, step } from './rules.js';
import { rankOf } from './tree.js';

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;
/** Where in `GOALS` the goal to grow the tree was put in. */
const TREE_GOAL = 5;

/** Vựa Lúa: grow rice, make things of it and fill the village's orders. A run never ends by itself. */
export class RiceGame extends SoloGame<State, Input, unknown, Event> {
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

  /** The family's name, over all its generations. */
  score(state: State) {
    return Math.min(MAX_SCORE, Math.floor(state.allFame));
  }

  override readonly saveVersion = 3;
  /**
   * Version 2 has the tree of trades, and a goal for it at `TREE_GOAL`; version 3 has drones. What a
   * farm owns it keeps.
   */
  override upgrade(old: unknown, version: number): State | null {
    if (version !== 1 && version !== 2) return null;
    const state = old as State;
    if (version === 1) {
      if (state.goal >= TREE_GOAL) state.goal++;
      const owned = NODE_IDS.filter((id) => rankOf(state, id) > 0).length;
      if (owned) state.counts.nhanh = owned;
    }
    state.drones = [];
    return state;
  }

  override resume(state: State, awaySeconds: number) {
    goneFor(state, awaySeconds);
  }
}
