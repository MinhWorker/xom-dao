import { MAX_BATCH_TICKS, sin } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import { KINDS, MIXES, mixOf, RELIC_IDS, type RelicId, UPGRADE_IDS, UPGRADES } from './content.js';
import { rays, sparkAt, touches } from './fire.js';
import { type Event, type Fire, type Input, NIGHTS, type Shell, type State } from './model.js';
import { decide } from './player.js';
import { newRun, step } from './rules.js';
import { costOf, goalOf, LINK, level } from './tuning.js';

/** Plays until `done`, with the computer's inputs, and returns all that happened. */
function play(state: State, done: (state: State) => boolean, inputs = decide) {
  const events: Event[] = [];
  for (let i = 0; i < 40_000 && !done(state); i++)
    step(state, inputs(state), (e) => events.push(e));
  expect(done(state)).toBe(true);
  return events;
}
const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
/** A sky with only the given shells, all plain Cúc and still. */
function sky(at: [number, number][], ups: State['ups'] = {}) {
  const state = newRun(1);
  state.ups = ups;
  const [shell] = state.shells as [Shell];
  state.shells = at.map(([x, y], i) => ({
    ...shell,
    id: i + 1,
    k: 0,
    x: x * 16,
    y: y * 16,
    vx: 0,
    vy: 0,
  }));
  return state;
}
const shopping = (state: State) => state.phase === 'shop';
const quiet = () => [];

describe('fire', () => {
  const base = { x: 0, y: 0, life: 24, dx: 1024, dy: 0, arc: 0, far: 100, fall: 0, pop: 0, k: 0 };

  it('touches just what its sparks pass', () => {
    const fires: Fire[] = [
      { ...base, n: 8 },
      { ...base, n: 9, fall: 190, life: 45 },
      { ...base, n: 5, pop: 40 },
      { ...base, n: 7, arc: 2, fall: 200, dx: 0, dy: -1024 },
    ];
    for (const fire of fires) {
      const paths = rays(fire);
      const spots: (readonly [t: number, x: number, y: number])[] = [];
      for (const ray of paths)
        for (let t = 0; t <= fire.life; t += 0.1)
          spots.push([t, ...sparkAt(fire, ray, t / fire.life)]);
      const ends = paths.map((ray) => sparkAt(fire, ray, 1));
      for (let i = 0; i < 400; i++) {
        const mark = {
          x: sin(i * 1.7) * 160,
          y: sin(i * 2.3 + 1) * 160 + fire.fall / 2,
          vx: sin(i) * 0.3,
          vy: 0,
        };
        const away = (t: number, x: number, y: number) => {
          const dx = mark.x + mark.vx * t - x;
          const dy = mark.y - y;
          return dx * dx + dy * dy;
        };
        let least = Number.POSITIVE_INFINITY;
        for (const [t, x, y] of spots) least = Math.min(least, away(t, x, y));
        let nearest = Math.sqrt(least) - 15;
        if (fire.pop)
          for (const [x, y] of ends)
            nearest = Math.min(nearest, Math.sqrt(away(fire.life, x, y)) - fire.pop);
        const t = touches(fire, paths, mark, 15);
        if (nearest < -0.8) expect(t).toBeGreaterThan(0);
        if (nearest > 0.8) expect(t).toBe(0);
      }
    }
  });

  it('spreads a ring by distance', () => {
    const ring = { ...base, n: 0, far: 165, life: 14 };
    const at = (x: number) => touches(ring, [], { x, y: 0, vx: 0, vy: 0 }, 15);
    expect(at(40)).toBeGreaterThan(0);
    expect(at(150)).toBeGreaterThan(at(40));
    expect(at(200)).toBe(0);
  });
});

describe('a night', () => {
  it('goes from the shot through a chain to the workshop', () => {
    const state = sky([
      [500, 250],
      [534, 250],
      [1100, 500],
    ]);
    act(state, { act: 'fire', x: 450, y: 250 });
    expect(state.phase).toBe('fire');
    play(state, shopping, quiet);
    expect(state.last).toMatchObject({ booms: 2, chain: 2, swept: false, eve: false });
    expect(state.cash).toBe(2);
    expect(state.booms).toBe(2);
    expect(state.night).toBe(1);
  });

  it('pays more for a cleared sky', () => {
    const state = sky([
      [500, 250],
      [560, 250],
    ]);
    act(state, { act: 'fire', x: 530, y: 250 });
    play(state, shopping, quiet);
    expect(state.last).toMatchObject({ booms: 2, cash: 3, swept: true });
  });

  it('only dries a damp shell at first', () => {
    const state = sky([[500, 250]], { moi: 1 });
    state.lights = 1;
    Object.assign(state.shells[0] ?? {}, { wet: 1 });
    act(state, { act: 'fire', x: 500, y: 250 });
    const events = play(state, (s) => s.quiet > 5, quiet);
    expect(events.filter((e) => e.kind === 'dried')).toHaveLength(1);
    expect(state.shells[0]?.wet).toBe(2);
    act(state, { act: 'fire', x: 500, y: 250 });
    play(state, shopping, quiet);
    expect(state.last?.booms).toBe(1);
    expect(state.last?.cash).toBeGreaterThanOrEqual(3);
  });

  it('burns along a string', () => {
    const state = sky(Array.from({ length: 6 }, (_, i) => [200 + i * LINK * 3, 250]));
    state.shells.forEach((s, i) => {
      s.next = i < 5 ? i + 2 : 0;
    });
    act(state, { act: 'fire', x: 160, y: 250 });
    play(state, shopping, quiet);
    expect(state.last?.booms).toBe(6);
  });

  it('mixes two kinds once the workshop knows how', () => {
    const at: [number, number][] = [
      [310, 250],
      [460, 250],
    ];
    for (const phoi of [0, 1]) {
      const state = sky(at, { phoi });
      Object.assign(state.shells[0] ?? {}, { k: 4 });
      act(state, { act: 'fire', x: 250, y: 250 });
      play(state, shopping, quiet);
      expect(state.last?.booms).toBe(2);
      expect(state.found).toEqual(phoi ? [mixOf(0, 4)] : []);
    }
  });

  it('has no second shot without lights', () => {
    const state = newRun(3);
    act(state, { act: 'fire', x: 100, y: 100 });
    act(state, { act: 'fire', x: 200, y: 100 });
    expect(state.flights).toHaveLength(1);
  });

  it('hangs anew when the window turns before the shot', () => {
    const state = newRun(3);
    act(state, { act: 'night', tall: true });
    expect(state.tall).toBe(true);
    act(state, { act: 'fire', x: 100, y: 100 }, { act: 'night', tall: false });
    expect(state.tall).toBe(true);
  });
});

describe('the workshop', () => {
  it('sells what is open and can be paid', () => {
    const state = newRun(1);
    state.phase = 'shop';
    state.cash = 1000;
    act(state, { act: 'buy', id: 'moi' });
    expect(level(state, 'moi')).toBe(0);
    const price = costOf(state, 'dau');
    act(state, { act: 'buy', id: 'dau' }, { act: 'buy', id: 'moi' });
    expect(state.cash).toBe(1000 - price - UPGRADES.moi.cost);
    expect(level(state, 'moi')).toBe(1);
  });

  it('has every need on the bench and no two things in one place', () => {
    const places = new Set(UPGRADE_IDS.map((id) => UPGRADES[id].at.join()));
    expect(places.size).toBe(UPGRADE_IDS.length);
    expect(places.has('3,2')).toBe(false);
    for (let a = 0; a < KINDS.length; a++)
      for (let b = 0; b < a; b++) expect(MIXES[mixOf(a, b)]).toBeDefined();
  });
});

describe('Giao thừa', () => {
  const eve = (count: number) => {
    const state = newRun(5);
    state.phase = 'shop';
    state.night = NIGHTS;
    act(state, { act: 'night', tall: false });
    act(state, { act: 'fire', x: 500, y: 250 });
    state.clock = 40;
    state.count = count;
    play(state, (s) => s.phase !== 'fire', quiet);
    return state;
  };

  it('offers a secret and a new place when the goal is met', () => {
    const state = eve(goalOf(0));
    expect(state.last).toMatchObject({ eve: true, met: true });
    expect(state).toMatchObject({ phase: 'pick', place: 1, year: 2, night: 0 });
    expect(new Set(state.offer).size).toBe(3);
    const [id] = state.offer as [RelicId];
    act(state, { act: 'pick', id });
    expect(state.relics).toEqual([id]);
    expect(state.phase).toBe('shop');
  });

  it('comes again at the same place when it is not', () => {
    expect(eve(0)).toMatchObject({ phase: 'shop', place: 0, year: 2, night: 0 });
  });
});

it('stays small and light with everything bought', () => {
  const state = newRun(9);
  for (const id of UPGRADE_IDS) state.ups[id] = UPGRADES[id].max;
  state.relics = [...RELIC_IDS];
  state.place = 4;
  let size = 0;
  /** The paths worked out at each tick: every spark against every shell. */
  const work: number[] = [];
  while (state.year < 2 && work.length < 40_000) {
    let paths = 0;
    const shells = state.shells.length;
    step(state, decide(state), (e) => {
      if (e.kind === 'spark') paths += Math.max(1, e.fire.n) * shells;
    });
    work.push(paths);
    if (work.length % 15 === 0) size = Math.max(size, JSON.stringify(state).length);
  }
  expect(state.year).toBe(2);
  // The server refuses a view of 64 KB.
  expect(size).toBeLessThan(45_000);
  // It also refuses moves that take it 250 ms. The most it is sent at once is `MAX_BATCH_TICKS`, and a
  // computer works out at least 40,000 paths a millisecond; a count, unlike a clock, is the same on a busy one.
  let batch = 0;
  let most = 0;
  work.forEach((paths, i) => {
    batch += paths - (work[i - MAX_BATCH_TICKS] ?? 0);
    most = Math.max(most, batch);
  });
  expect(most).toBeLessThan(6_000_000);
});

it('plays the same from a copy', () => {
  const one = newRun(11);
  play(one, (s) => s.night === 3);
  const two = structuredClone(one);
  for (let i = 0; i < 600; i++) {
    const inputs = decide(one, 5);
    step(one, inputs, () => {});
    step(two, inputs, () => {});
  }
  expect(two).toEqual(one);
});
