import { describe, expect, it } from 'vitest';
import { readLevel, writeLevel } from './levels.js';
import { type Dir, drive, emptied, type No, parkedAt } from './lot.js';
import { ALL, type Event, GOALS, type Input, OPEN, PLACES, type State } from './model.js';
import { ParkingGame } from './ParkingGame.js';
import {
  after,
  count,
  goalsFor,
  isOpen,
  levelAt,
  movesOf,
  newRun,
  nextOf,
  step,
  total,
} from './rules.js';
import { solve } from './solve.js';

const play = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
const wayOf = (level: number) =>
  levelAt(level).way.map((move): Input => ({ act: 'drive', ...move }));

/** One move on a lot written like a level, without its last two words. */
const go = (written: string, vehicle: number, dir: Dir) => {
  const lot = readLevel(`${written} 1 `);
  return drive(lot, parkedAt(lot), { vehicle, dir });
};
const nosesOf = (made: ReturnType<typeof go>) => (typeof made === 'string' ? made : made.now.noses);

describe('a drive', () => {
  it('takes a motorbike forwards until something is in the way', () => {
    expect(nosesOf(go('...../..... D 1 m0R10,m1D41 01', 0, 'R'))).toEqual([3, 9]);
    expect(nosesOf(go('...#./..... - 1 m0R10 0', 0, 'R'))).toEqual([2]);
    expect(go('...../..... - 1 m0R10,m1D21 01', 0, 'R')).toBe<No>('stuck');
    expect(go('...../..... - 1 m0R10 0', 0, 'L')).toBe<No>('way');
  });

  it('stops at a fence and leaves by an open side', () => {
    expect(go('..... R 1 m0R10 0', 0, 'R')).toMatchObject({ out: false, steps: 3 });
    expect(go('..... - 1 m0R10 0', 0, 'R')).toMatchObject({ out: true, handed: [0], bay: -1 });
  });

  it('takes a bicycle any way and a cyclo there and back', () => {
    for (const dir of ['R', 'D', 'L', 'U'] as const)
      expect(go('.../.../... - 1 d0R11 0', 0, dir)).toMatchObject({ out: true });
    expect(go('.... L 1 l0R20 0', 0, 'L')).toMatchObject({ out: false, now: { noses: [1] } });
    expect(go('.... - 1 l0R20 0', 0, 'L')).toMatchObject({ out: true });
    expect(go('..../.... - 1 l0R20 0', 0, 'D')).toBe<No>('way');
  });

  it('lets a three-wheeler shove all that rolls, but nothing off the lot', () => {
    expect(go('....... - 1 g0R20,d1U40 01', 0, 'R')).toMatchObject({
      out: false,
      steps: 3,
      shoved: [{ vehicle: 1, from: 1 }],
      now: { noses: [5, 6] },
    });
    // One shoves the next on.
    expect(nosesOf(go('....... - 1 g0R20,d1U30,d2U50 012', 0, 'R'))).toEqual([4, 5, 6]);
    expect(go('...../..... - 1 g0R20,m1D31! 01', 0, 'R')).toBe<No>('stuck');
    expect(go('....../....../...... - 1 g0R20,g1D32 01', 0, 'R')).toBe<No>('stuck');
  });

  it('keeps a chained one until its owner is first', () => {
    expect(go('... - 1 m0R10!,d1U20 10', 0, 'R')).toBe<No>('locked');
    expect(go('... - 1 m0R10! 0', 0, 'R')).toMatchObject({ handed: [0] });
  });

  it('sends one that is not wanted yet to wait, if there is room', () => {
    const lot = readLevel('.../.../... - 1 m0R10,m1R11,m2R12 102 1 ');
    const first = drive(lot, parkedAt(lot), { vehicle: 0, dir: 'R' });
    if (typeof first === 'string') throw new Error(first);
    expect(first).toMatchObject({ bay: 0, handed: [], now: { bays: [0], served: 0 } });
    expect(drive(lot, first.now, { vehicle: 2, dir: 'R' })).toBe<No>('full');
    // The first customer goes, and the next one's has been waiting.
    expect(drive(lot, first.now, { vehicle: 1, dir: 'R' })).toMatchObject({
      handed: [1, 0],
      now: { bays: [-1], served: 2 },
    });
  });
});

describe('levels', () => {
  it('are twelve to a place, all different', () => {
    for (const [place] of PLACES.entries())
      expect(ALL.filter((l) => l.place === place)).toHaveLength(12);
    expect(new Set(ALL.map((l) => l.written)).size).toBe(ALL.length);
  });

  it.each(ALL.map((l, i) => [i, l] as const))('level %i is what it says', (i, { written }) => {
    const level = levelAt(i);
    expect(writeLevel(level, level.chain, level.way)).toBe(written);
    const made = level.way.map((m) => String.fromCharCode(97 + m.vehicle) + m.dir).join('');
    const { parked, chain } = after(level, made);
    expect(emptied(level, parked)).toBe(true);
    expect(chain).toBe(level.chain);
    expect(chain).toBeGreaterThan(1);
    // Nobody waits for a vehicle that is not there, and a colour is one kind of vehicle.
    expect(level.vehicles.map((v) => v.colour).sort()).toEqual([...level.queue].sort());
    const kinds = new Map(level.vehicles.map((v) => [v.colour, v.kind]));
    for (const v of level.vehicles) expect(v.kind).toBe(kinds.get(v.colour));
    // No way with such a chain is shorter, as far as can be seen in a moment.
    const { way, sure } = solve(level, parkedAt(level), { chain, most: 20_000 });
    if (way && sure) expect(way.length).toBe(level.par);
  });

  it('bring in one new thing with each place', () => {
    const kinds = (place: number) =>
      new Set(
        ALL.flatMap((l, i) =>
          l.place === place ? levelAt(i).vehicles.map((v) => (v.locked ? 'locked' : v.kind)) : [],
        ),
      );
    expect(kinds(0)).toEqual(new Set(['may']));
    expect(kinds(1)).toEqual(new Set(['may', 'dap']));
    expect(kinds(2)).toContain('lo');
    expect(kinds(3)).toContain('locked');
    expect(kinds(4)).toContain('gac');
    for (const what of ['may', 'dap', 'lo', 'gac', 'locked']) expect(kinds(5)).toContain(what);
  });
});

describe('a run', () => {
  it('gives a level its helmets and opens the next', () => {
    const state = newRun();
    const events = play(state, ...wayOf(0));
    expect(events.at(-1)).toEqual({ kind: 'done', got: 7, before: 0 });
    expect(state.done).toBe(true);
    expect(total(state.helmets)).toBe(3);
    expect(nextOf(state.helmets, 0)).toBe(1);
    // It is over: only starting again or another level goes on.
    expect(play(state, { act: 'undo' }, wayOf(0)[0] as Input, { act: 'hint' })).toEqual([]);
    play(state, { act: 'open', level: 1 });
    expect(state).toMatchObject({ level: 1, moves: '', done: false });
  });

  it('gathers the helmets of several tries and never takes one back', () => {
    const state = newRun();
    play(state, { act: 'hint' }, ...wayOf(0));
    expect(state.helmets[0]).toBe(GOALS.empty);
    play(state, { act: 'again' });
    expect(state.hinted).toBe(false);
    play(state, ...wayOf(0));
    expect(count(state.helmets[0] as number)).toBe(3);
    play(state, { act: 'again' }, { act: 'hint' }, ...wayOf(0));
    expect(count(state.helmets[0] as number)).toBe(3);
  });

  it('knows its goals', () => {
    const level = { par: 6, chain: 3 };
    expect(goalsFor(level, 6, 2, false)).toBe(GOALS.empty | GOALS.moves);
    expect(goalsFor(level, 7, 3, false)).toBe(GOALS.empty | GOALS.chain);
    expect(goalsFor(level, 6, 3, true)).toBe(GOALS.empty);
  });

  it('takes moves back to the very start', () => {
    const state = newRun();
    const [a, b] = wayOf(0) as [Input, Input];
    play(state, a);
    const once = structuredClone(state);
    play(state, b, { act: 'undo' });
    expect(state).toEqual(once);
    play(state, { act: 'undo' }, { act: 'undo' });
    expect(state).toEqual(newRun());
    expect(movesOf(state)).toBe(0);
  });

  it('says why nothing happens', () => {
    const state = newRun();
    const { vehicle, dir } = levelAt(0).way.at(-1) as { vehicle: number; dir: Dir };
    expect(play(state, { act: 'drive', vehicle, dir: dir === 'R' ? 'L' : 'R' })).toHaveLength(1);
    expect(state.moves).toBe('');
    expect(play(state, { act: 'drive', vehicle: 25, dir: 'R' })).toEqual([]);
  });

  it('keeps a few unsolved levels open', () => {
    const helmets = newRun().helmets;
    expect(isOpen(helmets, OPEN - 1)).toBe(true);
    expect(isOpen(helmets, OPEN)).toBe(false);
    helmets[0] = 1;
    expect(isOpen(helmets, OPEN)).toBe(true);
    const state = newRun();
    expect(play(state, { act: 'open', level: 40 })).toEqual([]);
    expect(
      nextOf(
        ALL.map(() => 1),
        3,
      ),
    ).toBe(-1);
  });

  it('is saved whole and gets the levels added since', () => {
    const game = new ParkingGame();
    const state = newRun();
    play(state, ...wayOf(0));
    const saved = structuredClone(state);
    saved.helmets.length = 5;
    game.resume(saved);
    expect(saved).toEqual(state);
    expect(game.score(saved)).toBe(3);
  });
});

describe('the search', () => {
  it('goes on from anywhere and knows when there is no way', () => {
    const level = levelAt(8);
    const [first] = level.way;
    const { parked } = after(level, String.fromCharCode(97 + (first?.vehicle ?? 0)) + first?.dir);
    const { way } = solve(level, parked, { haste: 3 });
    expect(way?.length).toBeGreaterThanOrEqual(level.par - 1);
    // Both wait for each other for good.
    const lot = readLevel('.... - 1 m0R10,m1L20 01 1 ');
    expect(solve(lot, parkedAt(lot), {})).toMatchObject({ way: null, sure: true });
  });
});
