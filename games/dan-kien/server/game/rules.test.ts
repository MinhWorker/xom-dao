import { describe, expect, it } from 'vitest';
import { AntGame } from './AntGame.js';
import { foodOf, KINDS, MAP, NEST, ZONES } from './content.js';
import { lay } from './house.js';
import { DOWN, type Event, HAUL, type Input, type State } from './model.js';
import { costOf, level, workersOf } from './nest.js';
import { blocked, trailFrom, walkable, walkOf } from './path.js';
import { decide } from './player.js';
import { goneFor, newRun, step } from './rules.js';

const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
/** Goes on until `done`, with nobody playing unless `inputs` says so. */
function play(
  state: State,
  done: (state: State) => boolean,
  inputs: (state: State) => Input[] = () => [],
) {
  const events: Event[] = [];
  for (let i = 0; i < 30_000 && !done(state); i++)
    step(state, inputs(state), (e) => events.push(e));
  expect(done(state)).toBe(true);
  return events;
}
const seconds = (state: State, n: number, inputs?: (state: State) => Input[]) => {
  let left = n * 10;
  return play(state, () => left-- <= 0, inputs);
};
/** An empty floor where nothing falls, calls or comes down. */
function bare(zone = 0) {
  const state = newRun(1);
  state.open = zone + 1;
  if (zone) act(state, { act: 'go', zone });
  Object.assign(state, { morsels: [], fallIn: 1e9, stompIn: 1e9, honeyIn: 1e9 });
  state.foeIn = state.foeIn.map(() => 1e9);
  for (let i = 0; i < 4; i++) state.foeIn[i] = 1e9;
  return state;
}
const trail = (...pts: number[]): Input => ({ act: 'trail', pts });
const straight = trail(NEST.x, NEST.y, 400, 320);

describe('trails', () => {
  it('goes around what stands on the floor', () => {
    for (const [zone, { blocks }] of ZONES.entries())
      for (const b of blocks) {
        const pts = walkable(zone, [NEST.x, NEST.y, b.x, b.y, 1180, 600]);
        const walk = walkOf(pts);
        for (let s = 0; s < walk.length; s += 5) {
          const { x, y } = walk.at(s);
          expect(blocked(zone, x, y, 4)).toBe(false);
        }
        expect(walk.near(1180, 600).far).toBeLessThan(1);
      }
  });

  it('starts in the nest whichever way it is drawn', () => {
    for (const pts of [
      [NEST.x + 20, NEST.y, 300, 300, 500, 330],
      [500, 330, 300, 300, NEST.x + 20, NEST.y],
    ]) {
      const laid = trailFrom(0, pts, []) ?? [];
      expect(walkOf(laid).at(0)).toMatchObject({ x: NEST.x, y: NEST.y });
      expect(walkOf(laid).near(500, 330).far).toBeLessThan(1);
    }
  });

  it('keeps only as many as the nest can scent', () => {
    const state = bare();
    act(state, straight);
    act(state, trail(NEST.x, NEST.y, 300, 100));
    act(state, trail(NEST.x, NEST.y, 300, 560));
    expect(state.trails.filter(({ gone }) => !gone)).toHaveLength(2);
  });
});

describe('fetching', () => {
  it('carries a heap home bit by bit', () => {
    const state = bare();
    lay(state, 'com', 400, 320);
    const bits = state.morsels[0]?.left ?? 0;
    act(state, straight);
    const events = play(state, ({ morsels }) => !morsels.length);
    seconds(state, 8);
    expect(events.filter(({ kind }) => kind === 'grab')).toHaveLength(bits);
    expect(state.food).toBeCloseTo(bits, 5);
    expect(state.points).toBe(0);
  });

  it('hauls a whole food once enough ants hold it', () => {
    const state = bare();
    const peanut = lay(state, 'lac', 400, 320);
    act(state, straight);
    play(state, () => peanut.t > 0);
    expect(peanut.crew).toBeGreaterThanOrEqual(peanut.weight);
    expect(state.workers.some(({ m }) => m === HAUL)).toBe(true);
    const events = play(state, ({ morsels }) => !morsels.length);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'hauled', food: 'lac' }));
    expect(state.book.lac).toBe(1);
    expect(state.points).toBeGreaterThan(0);
  });

  it('does not stand forever at what it cannot lift', () => {
    const state = bare();
    lay(state, 'chay', 400, 320);
    lay(state, 'com', 420, 340);
    act(state, straight);
    seconds(state, 40);
    expect(state.food).toBeGreaterThan(0);
    expect(state.trails).toHaveLength(0);
  });

  it('opens the next place with the last trophy', () => {
    const state = newRun(3);
    state.rooms = { tho: 14, ham: 6, cua: 4 };
    act(state);
    const { x, y } = state.morsels.find(({ trophy }) => trophy === 0) ?? { x: 0, y: 0 };
    act(state, trail(NEST.x, NEST.y, x, y));
    const events = play(state, ({ open }) => open === 2);
    expect(events).toContainEqual({ kind: 'open', zone: 1 });
    act(state, { act: 'go', zone: 1 });
    expect(state.zone).toBe(1);
    expect(state.trails).toHaveLength(0);
  });
});

describe('dangers', () => {
  const below = () => {
    const state = bare();
    lay(state, 'com', 560, 320);
    act(state, trail(NEST.x, NEST.y, 560, 320));
    seconds(state, 3);
    const { s } = state.workers.find(({ t }) => t) ?? { s: 0 };
    const { x, y } = walkOf(state.trails[0]?.pts ?? []).at(s);
    state.stomp = { x: Math.round(x), y: Math.round(y), t: 0.5, alarm: false };
    return state;
  };

  it('knocks out who stands under a sandal', () => {
    const state = below();
    const events = seconds(state, 1);
    const hit = events.find((e) => e.kind === 'stomp');
    expect(hit?.kind === 'stomp' && hit.hit).toBeGreaterThan(0);
    expect(state.workers.some(({ m }) => m === DOWN)).toBe(true);
    seconds(state, 20);
    expect(state.workers.some(({ m }) => m === DOWN)).toBe(false);
  });

  it('spares everyone after an alarm and leaves more food', () => {
    const calm = below();
    const warned = below();
    const { x, y } = warned.stomp ?? { x: 0, y: 0 };
    act(warned, { act: 'alarm', x, y });
    act(calm);
    seconds(warned, 1);
    seconds(calm, 1);
    expect(warned.workers.some(({ m }) => m === DOWN)).toBe(false);
    expect(warned.morsels.length).toBeGreaterThan(calm.morsels.length);
  });
});

describe('the nest', () => {
  it('digs a room for food', () => {
    const state = bare();
    expect(act(state, { act: 'dig', room: 'tho' })[0]?.kind).toBe('no');
    state.food = 10;
    const cost = costOf(state, 'tho');
    const ants = workersOf(state);
    act(state, { act: 'dig', room: 'tho' });
    expect(state.food).toBeCloseTo(10 - cost, 5);
    expect(workersOf(state)).toBeGreaterThan(ants);
    state.food = 1e6;
    act(state, { act: 'dig', room: 'linh' });
    expect(level(state, 'linh')).toBe(0);
  });

  it('brings in a share of the income while away', () => {
    const state = bare();
    state.income = 10;
    goneFor(state, 30);
    expect(state.food).toBe(0);
    goneFor(state, 1000);
    expect(state.food).toBeGreaterThan(0);
    expect(state.away?.food).toBeCloseTo(state.food, 5);
    act(state, { act: 'back' });
    expect(state.away).toBeNull();
  });

  it('starts over in a new house with what the queen kept', () => {
    const state = newRun(2);
    act(state, { act: 'move' });
    expect(state.house).toBe(1);
    Object.assign(state, { open: 6, run: 5e8, points: 900, book: { lac: 3 }, rooms: { tho: 9 } });
    act(state, { act: 'move' });
    expect(state).toMatchObject({ house: 2, open: 1, zone: 0, points: 900, book: { lac: 3 } });
    expect(state.rooms.tho ?? 0).toBe(0);
    expect(state.jelly).toBeGreaterThan(0);
    const { jelly } = state;
    act(state, { act: 'perk', perk: 'dong' });
    expect(state.jelly).toBe(jelly - 1);
    expect(state.perks.dong).toBe(1);
  });
});

describe('a run', () => {
  const run = (seed: number, n: number) => {
    const state = newRun(seed);
    let i = 0;
    seconds(state, n, (s) => (i++ % 12 ? [] : decide(s)));
    return state;
  };

  it('is the same again from the same seed, also after a save', () => {
    const whole = run(7, 240);
    expect(run(7, 240)).toEqual(whole);
    const half = JSON.parse(JSON.stringify(whole)) as State;
    seconds(whole, 30);
    seconds(half, 30);
    expect(half).toEqual(whole);
  });

  it('reaches the second place and keeps its state small', () => {
    const state = run(11, 900);
    expect(state.open).toBeGreaterThan(1);
    expect(JSON.stringify(state).length).toBeLessThan(40_000);
    expect(new AntGame().score(state)).toBe(state.points);
  });

  it('lays all food where ants can reach it', () => {
    for (const [zone, { trophies, last }] of ZONES.entries())
      for (const { x, y, kind } of [...trophies, ...(last ? [last] : [])]) {
        expect(KINDS).toContain(kind);
        expect(x > 0 && y > 0 && x < MAP.w && y < MAP.h).toBe(true);
        const laid = trailFrom(zone, [NEST.x, NEST.y, x, y], []) ?? [];
        const food = foodOf(kind);
        const r = 'r' in food ? food.r : 0;
        expect(walkOf(laid).near(x, y).far).toBeLessThan(r + 10);
      }
  });
});
