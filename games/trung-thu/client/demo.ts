/** A Match of four computers run in the browser for `?demo`, and a staged moment for `?splash`: no server. */
import { botInput } from '../server/game/bot.js';
import {
  type BotLevel,
  COUNTDOWN_TICKS,
  type Fish,
  type FishKind,
  type LinePhase,
  type State,
} from '../server/game/model.js';
import { cast, copyState, newPond, placesOf, pull, step } from '../server/game/pond.js';
import type { LineEvent, ShownLine } from './present.js';

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const DEMO_NAMES = ['Minh', 'Long', 'Đăng', 'Nam'];

export class DemoMatch {
  tick = 0;
  state: State;
  private readonly rng: () => number;

  constructor(
    seed: number,
    seconds: number,
    private readonly level: BotLevel = 'normal',
  ) {
    this.rng = lcg(seed);
    this.state = newPond(4, seconds, this.rng);
  }

  get over() {
    const end = COUNTDOWN_TICKS + this.state.length;
    return this.tick >= end && this.state.lines.every((l) => l.phase !== 'reel');
  }

  /** How it ended, as a `match:state` push says it. */
  get result() {
    if (!this.over) return {};
    const places = placesOf(this.state);
    return { result: { seats: places.map((place, seat) => ({ player: `${seat}`, place })) } };
  }

  /** One server tick: everyone decides, then the pond moves on. */
  step() {
    const state = copyState(this.state);
    const open = this.tick >= COUNTDOWN_TICKS && this.tick < COUNTDOWN_TICKS + state.length;
    if (this.tick >= COUNTDOWN_TICKS)
      for (const { seat } of state.lines) {
        const input = botInput({
          state,
          player: { id: `${seat}`, name: '', bot: true, seat, left: false },
          players: [],
          options: { level: this.level, seconds: 90 },
          lastResult: null,
          rng: this.rng,
          tick: this.tick,
          dt: 0.05,
        });
        if (input?.act === 'pull') pull(state, seat);
        else if (input && open) cast(state, seat, input.x, input.z);
      }
    step(state, this.tick, this.rng, open);
    this.tick++;
    this.state = state;
  }
}

/** The moment the Hub's art shows: a golden carp leaping from the water between two waiting lines. */
export function splashScene() {
  const swimming = (
    [
      ['carp', 1.7, 1.5, 2.8],
      ['carp', -4.4, -0.9, 0.5],
      ['perch', 1.9, -0.4, -2.6],
      ['fry', -2.7, 1.7, 0.2],
      ['fry', -3.4, 2.1, 0.35],
      ['perch', 5.1, -0.7, 1.9],
      ['carp', -1.6, -2.4, -0.4],
    ] as [FishKind, number, number, number][]
  ).map(
    ([kind, x, z, dir], id): Fish => ({
      ...{ id, kind, x, z, dir, tx: 0, tz: 0, t: 0 },
      mode: 'swim',
      of: -1,
    }),
  );
  const line = (
    seat: number,
    phase: LinePhase,
    age: number,
    x: number,
    z: number,
    what: ShownLine['what'] = null,
  ): ShownLine => ({ seat, phase, age, x, z, what, fish: -1 });
  const lines = [
    line(0, 'wait', 3000, -5.4, 1.4),
    line(1, 'reel', -90, 4.6, 0.4, 'gold'),
    line(2, 'wait', 3000, 5.9, 1.2),
  ];
  const events: LineEvent[] = [{ kind: 'strike', seat: 1, x: 4.6, z: 0.4, what: 'gold' }];
  return { fish: swimming, lines, events };
}
