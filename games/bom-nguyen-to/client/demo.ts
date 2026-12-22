/** A Match of four computers run in the browser for `?demo`, and a staged moment for `?splash`: no server. */
import {
  blastCells,
  bombFor,
  burn,
  cool,
  copyState,
  dash,
  newArena,
  pickUp,
  placeBomb,
  placesOf,
  shrink,
  sides,
  useSkill,
  walk,
} from '../server/game/arena.js';
import { botInput } from '../server/game/bot.js';
import {
  BLAST_TICKS,
  type Bomb,
  type BotLevel,
  COUNTDOWN_TICKS,
  ELEMENTS,
  type Element,
  fightAt,
  MATCH_TICKS,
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

export interface DemoOptions {
  seed?: number;
  level?: BotLevel;
  teams?: boolean;
  /** Seconds the pick stays open. */
  pick?: number;
  /** Seconds of the fight left out at its start (rings of stone fall late). */
  skip?: number;
}

export class DemoMatch {
  tick = 0;
  state: State;
  private readonly rng: () => number;
  private readonly level: BotLevel;
  private readonly pickTicks: number;
  private readonly skip: number;

  constructor({ seed = 7, level = 'normal', teams = false, pick = 0, skip = 0 }: DemoOptions = {}) {
    this.rng = lcg(seed);
    this.level = level;
    this.pickTicks = pick * 20;
    this.skip = Math.min(skip * 20, MATCH_TICKS - 100);
    this.state = newArena(4, teams, this.rng);
    this.state.players.forEach((p, i) => {
      p.element = ELEMENTS[(i + seed) % ELEMENTS.length] as Element;
    });
  }

  get over() {
    return [...sides(this.state).values()].filter((s) => s.standing).length <= 1;
  }

  /** How it ended, as a `match:state` push says it. */
  get result() {
    if (!this.over) return {};
    const places = placesOf(this.state);
    return { result: { seats: places.map((place, seat) => ({ player: `${seat}`, place })) } };
  }

  /** One server tick: everyone decides, then `ElementGame.tick`'s steps. */
  step() {
    const state = copyState(this.state);
    const next = this.tick + 1;
    if (state.phase === 'pick') {
      if (next >= this.pickTicks) {
        state.phase = 'fight';
        // An earlier start brings the falling stones closer.
        state.startAt = next;
      }
    } else if (this.tick >= fightAt(state)) {
      if (this.skip && this.tick === fightAt(state)) state.startAt -= this.skip;
      for (const p of state.players) {
        const input = botInput({
          state,
          player: { id: `${p.seat}`, name: '', bot: true, seat: p.seat, left: false },
          players: [],
          options: { mode: 'solo', level: this.level },
          lastResult: null,
          rng: this.rng,
          tick: this.tick,
          dt: 0.05,
        });
        if (!input || p.out !== null) continue;
        if (input.skill) useSkill(state, p, this.tick);
        if (input.bomb) placeBomb(state, p);
        p.move = input.move;
        if (input.move !== 'none') p.facing = input.move;
        if (input.dash) dash(p);
      }
      for (const p of state.players) {
        if (p.out !== null) continue;
        walk(state, p);
        pickUp(state, p);
        cool(p);
      }
      burn(state, next, this.rng);
      shrink(state, next);
    }
    this.tick = next;
    this.state = state;
  }
}

/** The moment the Hub's art shows: fire, water and lightning going off between the four players. */
export function splashState(): State {
  const state = newArena(4, false, () => 1);
  state.phase = 'fight';
  state.startAt = -COUNTDOWN_TICKS - 200;
  state.rows = [
    '...c.c.c...',
    '.#c#.#.#.#c',
    'c.........c',
    '.#.#.#.#.#.',
    'c.......c..',
    '.#.#.#.#.#c',
    '.c.......c.',
    '.#c#.#c#.#.',
    '..c.c.c....',
  ];
  const place = (seat: number, x: number, y: number, element: Element, more: Partial<Player>) =>
    Object.assign(state.players[seat] as Player, { x, y, element, ...more });
  place(0, 2.5, 4.5, 'fire', { move: 'down', facing: 'down', boost: 80 });
  place(1, 8.5, 6.5, 'water', { move: 'down', facing: 'down' });
  place(2, 6.5, 6.5, 'lightning', { move: 'down', facing: 'down', boost: 60 });
  place(3, 3.5, 6.5, 'ice', { move: 'down', facing: 'down' });
  const bomb = (x: number, y: number, owner: number, kind: Bomb['kind'], fuse: number) => ({
    ...bombFor(state.players[owner] as Player, { x, y }, state.nextId++),
    kind,
    fuse,
  });
  state.bombs.push(bomb(1, 2, 0, 'fire', 24), bomb(10, 6, 1, 'water', 34));
  const burst = (x: number, y: number, owner: number, kind: Bomb['kind'], left: number) =>
    state.blasts.push({
      id: state.nextId++,
      owner,
      kind,
      cells: blastCells(state.rows, { ...bomb(x, y, owner, kind, 0), range: 2 }),
      x,
      y,
      damage: 50,
      left: BLAST_TICKS * left,
    });
  burst(5, 4, 0, 'fire', 0.7);
  burst(6, 2, 2, 'lightning', 0.75);
  state.items.push(
    { id: 90, kind: 'heal', x: 4, y: 0 },
    { id: 91, kind: 'range', x: 10, y: 4 },
    { id: 92, kind: 'speed', x: 7, y: 8 },
  );
  return state;
}
