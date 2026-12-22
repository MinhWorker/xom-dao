/** A Match of four computers run in the browser for `?demo`, and a staged moment for `?splash`: no server. */
import {
  blastCells,
  burn,
  copyState,
  newArena,
  placeBomb,
  placesOf,
  walk,
} from '../server/game/arena.js';
import { botInput } from '../server/game/bot.js';
import {
  BLAST_TICKS,
  type BotLevel,
  COUNTDOWN_TICKS,
  FUSE_TICKS,
  type Player,
  type State,
} from '../server/game/model.js';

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
    seed = 7,
    private readonly level: BotLevel = 'normal',
  ) {
    this.rng = lcg(seed);
    this.state = newArena(4, this.rng);
  }

  get over() {
    return this.state.players.filter((p) => p.out === null).length <= 1;
  }

  /** How it ended, as a `match:state` push says it. */
  get result() {
    if (!this.over) return {};
    const places = placesOf(this.state.players);
    return { result: { seats: places.map((place, seat) => ({ player: `${seat}`, place })) } };
  }

  /** One server tick: everyone decides, walks, and the bombs burn down. */
  step() {
    const state = copyState(this.state);
    if (this.tick >= COUNTDOWN_TICKS) {
      for (const p of state.players) {
        const input = botInput({
          state,
          player: { id: `${p.seat}`, name: '', bot: true, seat: p.seat, left: false },
          players: [],
          options: { level: this.level },
          lastResult: null,
          rng: this.rng,
          tick: this.tick,
          dt: 0.05,
        });
        if (!input || p.out !== null) continue;
        p.move = input.move;
        if (input.bomb) placeBomb(state, p);
      }
      for (const p of state.players) if (p.out === null) walk(state, p);
      burn(state, this.tick + 1);
    }
    this.tick++;
    this.state = state;
  }
}

/** The moment the Hub's art shows: an explosion between the players and a bomb about to follow. */
export function splashState(): State {
  const state = newArena(4, () => 1);
  state.rows = [
    '....c.c....',
    '.#c#.#.#c#.',
    'c.........c',
    '.#.#.#.#.#c',
    'c.c......c.',
    '.#.#.#.#.#.',
    '.c........c',
    '.#c#.#.#c#.',
    '...cc..c...',
  ];
  const stand = (seat: number, x: number, y: number, move: Player['move']) =>
    Object.assign(state.players[seat] as Player, { x, y, move });
  stand(0, 2.6, 2.5, 'left');
  stand(1, 9.3, 6.5, 'right');
  stand(2, 7.5, 2.5, 'right');
  stand(3, 4.5, 6.6, 'down');
  state.bombs.push(
    { id: 0, owner: 1, x: 8, y: 6, fuse: FUSE_TICKS * 0.6, free: [] },
    { id: 1, owner: 0, x: 2, y: 5, fuse: 9, free: [] },
  );
  state.blasts.push({ cells: blastCells(state.rows, 6, 4), left: BLAST_TICKS * 0.72 });
  return state;
}
