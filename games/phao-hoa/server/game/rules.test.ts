import { seededRng } from '@xomdao/sdk';
import { MAX_BATCH_TICKS, sin } from '@xomdao/solo';
import { describe, expect, it, vi } from 'vitest';
import {
  KINDS,
  MIXES,
  mixOf,
  RELIC_IDS,
  type RelicId,
  ROOT,
  UPGRADE_IDS,
  UPGRADES,
} from './content.js';
import { AHEAD, glide, jointAt, summon } from './dragon.js';
import { FireworkGame } from './FireworkGame.js';
import { rays, sparkAt, touches } from './fire.js';
import {
  type Dragon,
  type Event,
  type Fire,
  type Input,
  NIGHTS,
  type Shell,
  type State,
} from './model.js';
import { decide } from './player.js';
import { newRun, step } from './rules.js';
import { costOf, dragonComes, goalOf, LINK, level, payRate } from './tuning.js';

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
      // Where every spark is at every moment, worked out once for all the marks: x, y, time.
      const moments: number[] = [];
      for (const ray of paths)
        for (let t = 0; t <= fire.life; t += 0.05)
          moments.push(...sparkAt(fire, ray, t / fire.life), t);
      const sparks = Float64Array.from(moments);
      for (let i = 0; i < 400; i++) {
        const mark = {
          x: sin(i * 1.7) * 160,
          y: sin(i * 2.3 + 1) * 160 + fire.fall / 2,
          vx: sin(i) * 0.3,
          vy: 0,
        };
        let closest = Number.POSITIVE_INFINITY;
        for (let at = 0; at < sparks.length; at += 3) {
          const dx = mark.x + mark.vx * (sparks[at + 2] as number) - (sparks[at] as number);
          const dy = mark.y - (sparks[at + 1] as number);
          closest = Math.min(closest, dx * dx + dy * dy);
        }
        let nearest = Math.sqrt(closest) - 15;
        for (const ray of paths) {
          const [x, y] = sparkAt(fire, ray, 1);
          if (fire.pop)
            nearest = Math.min(
              nearest,
              Math.hypot(mark.x + mark.vx * fire.life - x, mark.y - y) - fire.pop,
            );
        }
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

  it('takes parts, not money, for drones, once there are any', () => {
    const state = newRun(1);
    state.phase = 'shop';
    state.cash = 1000;
    act(state, { act: 'buy', id: 'quay' });
    expect(level(state, 'quay')).toBe(0);
    state.parts = UPGRADES.quay.cost;
    act(state, { act: 'buy', id: 'quay' });
    expect(state).toMatchObject({ cash: 1000, parts: 0, ups: { quay: 1 } });
  });

  it('has every need on the bench and no two things in one place', () => {
    const places = new Set(UPGRADE_IDS.map((id) => `${UPGRADES[id].drone} ${UPGRADES[id].at}`));
    expect(places.size).toBe(UPGRADE_IDS.length);
    for (const id of UPGRADE_IDS) {
      const { at, needs, drone } = UPGRADES[id];
      expect(at).not.toEqual(ROOT);
      if (needs) expect(UPGRADES[needs].drone).toBe(drone);
    }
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

describe('the dragon', () => {
  /** A night with a dragon and nothing else but the given shells. */
  const hunted = (at: [number, number][]) => {
    const state = sky(at);
    state.place = 2;
    state.dragon = summon(state);
    return state as State & { dragon: Dragon };
  };

  it('comes from the second place on, and to Giao thừa from the third', () => {
    const nights = (place: number, san = 0) => {
      const state = Object.assign(newRun(1), { place, ups: { san } });
      return Array.from({ length: 8 }, (_, night) => dragonComes(Object.assign(state, { night })));
    };
    const count = (list: boolean[]) => list.filter(Boolean).length;
    expect(count(nights(0, 3))).toBe(0);
    expect(count(nights(1))).toBe(1);
    expect(nights(2)[NIGHTS]).toBe(true);
    expect(count(nights(2))).toBe(3);
    expect(count(nights(2, 3))).toBe(6);
  });

  it('flies just where it was going to be', () => {
    const state = hunted([
      [900, 300],
      [1500, 700],
    ]);
    const { dragon } = state;
    for (let i = 0; i < 300; i++) {
      const t = (i * 7) % AHEAD;
      const body = dragon.body.map((_, j) => jointAt(dragon, j, t));
      const later = structuredClone(state) as typeof state;
      for (let j = 0; j < t; j++) glide(later, later.dragon);
      expect(later.dragon.body.map((_, j) => jointAt(later.dragon, j))).toEqual(body);
      if (i === 90) dragon.body.splice(3, 2);
      glide(state, dragon);
    }
  });

  it('swallows shells before the shot, no more than it has room for', () => {
    const state = hunted(
      Array.from({ length: 40 }, (_, i) => [200 + (i % 10) * 220, 200 + Math.floor(i / 10) * 230]),
    );
    const events: Event[] = [];
    for (let i = 0; i < 4000; i++) step(state, [], (e) => events.push(e));
    const eaten = events.filter((e) => e.kind === 'ate').length;
    expect(eaten).toBe(state.dragon.body.length - 1);
    expect(state.shells).toHaveLength(40 - eaten);
    expect(state.phase).toBe('ready');
  });

  /** Fires at joint `i` as soon as the dragon is well inside the sky. */
  const hit = (state: State & { dragon: Dragon }, i: number) => {
    for (let j = 0; j < 170; j++) step(state, [], () => {});
    const [x, y] = jointAt(state.dragon, i, 14).map(Math.round) as [number, number];
    act(state, { act: 'fire', x, y });
  };

  it('has what it swallowed go off inside it, and leaves parts behind', () => {
    const state = hunted([]);
    state.dragon.need = 99;
    for (const joint of state.dragon.body.slice(1, 9)) joint.ate = 0;
    hit(state, 5);
    const events = play(state, shopping, quiet);
    expect(events.filter((e) => e.kind === 'burst' && e.belly).length).toBeGreaterThan(2);
    expect(events.some((e) => e.kind === 'down')).toBe(true);
    expect(state.last?.dragon).toMatchObject({ beaten: false });
    expect(state.parts).toBe(state.last?.parts);
    expect(state.parts).toBeGreaterThan(0);
  });

  it('comes down when enough of it is knocked out, and pays for good', () => {
    const state = hunted([]);
    state.dragon.need = 1;
    state.dragon.body.forEach((joint) => {
      joint.hp = 1;
    });
    const before = payRate(state);
    hit(state, 5);
    const events = play(state, shopping, quiet);
    expect(events.filter((e) => e.kind === 'slain')).toHaveLength(1);
    expect(state).toMatchObject({ slain: 1, dragon: null });
    expect(state.last).toMatchObject({ swept: true, dragon: { beaten: true } });
    expect(payRate(state)).toBeCloseTo(before * 1.1);
  });
});

describe('the drones', () => {
  it('carry fire over to shells that no spark reaches', () => {
    for (const doan of [0, 1]) {
      const state = sky([[720, 280]], { doan });
      if (doan)
        state.drones = [
          { id: 9, x: 330 * 16, y: 250 * 16, vx: 0, vy: 0, fuse: 0, left: 0, by: -1 },
        ];
      act(state, { act: 'fire', x: 250, y: 250 });
      play(state, shopping, quiet);
      expect(state.last?.booms).toBe(doan);
    }
  });

  it('hang new shells for a long chain', () => {
    const state = sky(
      Array.from({ length: 30 }, (_, i) => [200 + i * 40, 300]),
      { tiep: 3 },
    );
    state.shells.forEach((s, i) => {
      s.next = i < 29 ? i + 2 : 0;
    });
    act(state, { act: 'fire', x: 200, y: 300 });
    const events = play(state, shopping, quiet);
    expect(events.filter((e) => e.kind === 'hung').length).toBeGreaterThanOrEqual(3);
  });
});

it('throws small shells out of a Pháo mẹ, which burst by themselves', () => {
  const state = sky([[600, 300]]);
  Object.assign(state.shells[0] ?? {}, { k: 5 });
  act(state, { act: 'fire', x: 600, y: 300 });
  play(state, shopping, quiet);
  expect(state.last).toMatchObject({ booms: 4, swept: true });
});

it('goes on with a run saved before there were drones', () => {
  const game = new FireworkGame();
  const now = newRun(3);
  const { parts, slain, drones, dragon, scrap, fight, ...old } = now;
  expect(game.upgrade({ ...old, last: null }, 1)).toEqual(now);
  expect(game.upgrade(old, 0)).toBeNull();
});

it('stays small and light with everything bought', () => {
  const state = newRun(9);
  // Aimed the same each time, or the counts below would differ from run to run.
  const random = vi.spyOn(Math, 'random').mockImplementation(seededRng(1));
  for (const id of UPGRADE_IDS) state.ups[id] = UPGRADES[id].max;
  state.relics = [...RELIC_IDS];
  state.place = 5;
  state.slain = 12;
  // The last nights are the heaviest: a dragon comes, then Giao thừa.
  state.night = 6;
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
  random.mockRestore();
  expect(state.year).toBe(2);
  // The server refuses a view of 64 KB.
  expect(size).toBeLessThan(45_000);
  // It also refuses moves that take it 250 ms. The most it is sent at once is `MAX_BATCH_TICKS`, and a
  // computer works out at least 60,000 paths a millisecond; a count, unlike a clock, is the same on a busy one.
  let batch = 0;
  let most = 0;
  work.forEach((paths, i) => {
    batch += paths - (work[i - MAX_BATCH_TICKS] ?? 0);
    most = Math.max(most, batch);
  });
  expect(most).toBeLessThan(10_000_000);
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
