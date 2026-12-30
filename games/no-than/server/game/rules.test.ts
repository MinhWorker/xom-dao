import { testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import server from '../index.js';
import { aimOf } from './arms.js';
import { CitadelGame } from './CitadelGame.js';
import {
  ARM_IDS,
  BUILD_IDS,
  type BuildId,
  FOES,
  kindOf,
  NODE_IDS,
  NODES,
  PERK_IDS,
  PLACES,
} from './content.js';
import { cellOf, columnOf, groundOf, middleOf, plotFree } from './field.js';
import { addFoe, light } from './foes.js';
import { hurt } from './harm.js';
import { type Event, H, type Input, PLOT, type State, TICK_RATE, W, WALL } from './model.js';
import { nightOf } from './nights.js';
import { aimAt, plan } from './player.js';
import {
  buildCost,
  cityHp,
  clawsFor,
  grown,
  mostOf,
  nodeCost,
  placeOf,
  stormSeconds,
} from './power.js';
import { goneFor, newRun, scoreOf, step } from './rules.js';

/** A run with everything open and money for all of it. */
function rich(night = 1): State {
  const state = newRun(5);
  for (const id of NODE_IDS) state.ups[id] = NODES[id].room ? NODES[id].max : 1;
  Object.assign(state, { cash: 1e9, night, held: night - 1, best: night - 1 });
  return state;
}
function run(state: State, ticks: number, inputs: Input[] = []): Event[] {
  const events: Event[] = [];
  for (let i = 0; i < ticks; i++) step(state, i ? [] : inputs, (e) => events.push(e));
  return events;
}
/** An empty night: nobody comes but who the test puts there. */
function still(state: State) {
  run(state, 1, [{ act: 'night' }]);
  state.come = nightOf(state.night).arrivals.length - 1;
  state.clock = -1e6;
  state.cd = 1e9;
  return state;
}
const put = (state: State, id: string, x: number, y: number) =>
  addFoe(state, kindOf(id), x, y, () => {});

describe('content', () => {
  it('has maps of the right size that leave a way through', () => {
    PLACES.forEach(({ map, boss }, i) => {
      expect(map.length).toBe(H);
      for (const row of map) expect(row).toMatch(new RegExp(`^[.#~]{${W}}$`));
      expect(kindOf(boss)).toBeGreaterThan(0);
      const { next } = groundOf({ ...newRun(1), night: i * 10 + 1 });
      for (let y = 0; y < H; y++) expect(next.walk[cellOf(W - 1, y)]).toBeGreaterThanOrEqual(0);
    });
  });

  it('has upgrades that can all be reached', () => {
    const open = new Set<string>();
    for (let round = 0; round < 10; round++)
      for (const id of NODE_IDS) if (NODES[id].needs.every((need) => open.has(need))) open.add(id);
    expect(open.size).toBe(NODE_IDS.length);
  });

  it('brings every foe in some night, new ones first', () => {
    FOES.forEach((foe, kind) => {
      const { groups } = nightOf(foe.from);
      expect(groups.map((group) => group.kind)).toContain(kind);
    });
    expect(nightOf(7)).toEqual(nightOf(7));
  });

  it('multiplies like a power', () => {
    expect(grown(1.2, 0)).toBe(1);
    expect(grown(1.2, 13)).toBeCloseTo(1.2 ** 13, 8);
  });
});

describe('ways', () => {
  const lay = (state: State, id: BuildId, spots: [number, number][]) =>
    run(state, 1, [{ act: 'build', id, at: spots.map(([x, y]) => cellOf(x, y)) }]);
  const wayFrom = (state: State, gait: 'walk' | 'ram' | 'swim' | 'hop', x: number, y: number) => {
    const { next } = groundOf(state);
    const way = [cellOf(x, y)];
    while (columnOf(way.at(-1) as number) >= WALL && way.length < 200)
      way.push(next[gait][way.at(-1) as number] as number);
    return way;
  };
  const column = (x: number, but: number[] = []) =>
    Array.from({ length: H }, (_, y): [number, number] => [x, y]).filter(
      ([, y]) => !but.includes(y),
    );

  it('leads around ramparts, and through them when there is no way around', () => {
    const state = rich();
    lay(state, 'luy', column(10, [0]));
    expect(wayFrom(state, 'walk', 16, 6)).toContain(cellOf(10, 0));
    // The boar does not care.
    expect(wayFrom(state, 'ram', 16, 6)).not.toContain(cellOf(10, 0));
    lay(state, 'luy', [[10, 0]]);
    const way = wayFrom(state, 'walk', 16, 6);
    expect(columnOf(way.at(-1) as number)).toBeLessThan(WALL);
  });

  it('makes swimmers look for water that others avoid', () => {
    const state = rich();
    for (const [x, y] of [6, 7, 8].flatMap((it) => column(it, [2])))
      state.lands.push({ at: cellOf(x, y), kind: 'hao', hp: 0 });
    const wet = (way: number[]) => way.filter((at) => groundOf(state).water[at]).length;
    expect(wet(wayFrom(state, 'walk', 14, 3))).toBe(0);
    expect(wet(wayFrom(state, 'swim', 14, 3))).toBeGreaterThan(2);
  });

  it('lets a foe hack through a closed rampart', () => {
    const state = rich();
    lay(state, 'luy', column(10));
    still(state);
    put(state, 'heo', 12, 6);
    const events = run(state, 20 * TICK_RATE);
    expect(events.some((e) => e.kind === 'broken')).toBe(true);
    expect(events.some((e) => e.kind === 'bite')).toBe(true);
  });
});

describe('fighting', () => {
  const life = (state: State, i = 0) => state.foes[i]?.hp ?? 0;

  it('shoots where the player aims, and at no one else', () => {
    const state = still(rich());
    put(state, 'heo', 12, 2);
    put(state, 'heo', 12, 10);
    const full = life(state);
    state.cd = 0;
    run(state, TICK_RATE, [{ act: 'aim', x: 12 * 8, y: 2 * 8 }]);
    expect(life(state, 0)).toBeLessThan(full);
    expect(life(state, 1)).toBe(full);
    expect(aimOf(state).y).toBeLessThan(0);
  });

  it('slows in water, except who swims', () => {
    const go = (id: string, wet: boolean) => {
      const state = rich();
      if (wet)
        for (let x = 8; x < 20; x++)
          for (const y of [4, 5, 6]) state.lands.push({ at: cellOf(x, y), kind: 'hao', hp: 0 });
      still(state);
      state.towers = [];
      const foe = put(state, id, 18.5, 5.5);
      foe.o = 0;
      run(state, TICK_RATE * 2);
      return 18.5 - foe.x;
    };
    expect(go('cua', true)).toBeLessThan(go('cua', false) * 0.75);
    expect(go('ran', true)).toBeGreaterThan(go('ran', false) * 1.1);
  });

  it('hurts the wet twice with lightning and puts out their fire', () => {
    const state = rich(11);
    still(state);
    const dry = put(state, 'quy', 6, 8.5);
    const wet = put(state, 'quy', 14.5, 0.5);
    const ground = groundOf(state);
    const full = dry.hp;
    for (const foe of [dry, wet]) hurt(state, ground, foe, { harm: 'set', dmg: 1 }, () => {});
    expect(full - wet.hp).toBeCloseTo(2 * (full - dry.hp));
    for (const foe of [dry, wet]) Object.assign(foe, { burn: 30, hot: 1 });
    run(state, 1);
    expect(dry.burn).toBeGreaterThan(0);
    expect(wet.burn).toBe(0);
  });

  it('spreads fire along trenches of oil, which burn out and fill again', () => {
    const state = rich();
    run(state, 1, [{ act: 'build', id: 'dau', at: [10, 11, 12, 13].map((x) => cellOf(x, 5)) }]);
    still(state);
    put(state, 'doi', 24, 1);
    light(state, cellOf(10, 5), () => {});
    const events = run(state, 2 * TICK_RATE);
    expect(events.filter((e) => e.kind === 'ablaze')).toHaveLength(3);
    run(state, 12 * TICK_RATE);
    expect(state.lands.every((land) => land.hp === 0)).toBe(true);
  });

  it('keeps fliers out of reach of stones, spikes and ramparts', () => {
    const state = rich();
    run(state, 1, [{ act: 'build', id: 'chong', at: [cellOf(10, 5), cellOf(9, 5)] }]);
    still(state);
    const bat = put(state, 'doi', 12, 5.5);
    const full = bat.hp;
    state.lobs.push({ x: 11.5, y: 5.5, t: 1, dmg: 100, r: 3 });
    run(state, 2 * TICK_RATE);
    expect(bat.hp).toBe(full);
    expect(bat.x).toBeLessThan(10);
  });

  it('fires a storm when it is charged, once', () => {
    const state = still(rich());
    put(state, 'cay', 20, 6);
    run(state, 1, [{ act: 'storm' }]);
    expect(state.storm).toBe(0);
    state.charge = 1;
    const events = run(state, 10, [{ act: 'storm' }, { act: 'storm' }]);
    expect(events.filter((e) => e.kind === 'storm')).toHaveLength(1);
    expect(state.storm).toBeLessThanOrEqual(stormSeconds(state) * TICK_RATE);
    expect(state.bolts.some((bolt) => bolt.gold)).toBe(true);
  });

  it('gives each boss its trick', () => {
    for (const foe of FOES.filter((it) => it.boss)) {
      const state = rich(foe.from);
      run(state, 1, [{ act: 'build', id: 'chieng', at: [cellOf(6, 5)] }]);
      still(state);
      put(state, foe.id, 14, 6);
      const events = run(state, 9 * TICK_RATE);
      expect(
        events.some((e) => e.kind === 'trick'),
        foe.id,
      ).toBe(true);
    }
  });
});

describe('building', () => {
  it('gives all the money back, whatever goes first', () => {
    const state = rich();
    const before = state.cash;
    const spots = [cellOf(6, 1), cellOf(6, 3), cellOf(6, 5)];
    run(state, 1, [
      { act: 'build', id: 'choi', at: spots },
      { act: 'raise', at: spots[1] as number },
      { act: 'raise', at: spots[1] as number },
      { act: 'build', id: 'luy', at: [cellOf(9, 1), cellOf(9, 2)] },
    ]);
    expect(state.towers).toHaveLength(3);
    expect(state.cash).toBeLessThan(before);
    run(state, 1, [
      ...[spots[1], cellOf(9, 1), spots[0], cellOf(9, 2), spots[2]].map(
        (at): Input => ({ act: 'raze', at: at as number }),
      ),
    ]);
    expect(state.cash).toBe(before);
    expect(state.towers).toHaveLength(0);
  });

  it('builds only on free ground, and towers also on mounds', () => {
    const state = rich();
    const rock = PLACES[0]?.map.findIndex((row) => row.includes('#')) ?? 0;
    const x = PLACES[0]?.map[rock]?.indexOf('#') ?? 0;
    const bad = [cellOf(x, rock), cellOf(PLOT.from - 1, 2), cellOf(PLOT.to, 2)];
    run(state, 1, [{ act: 'build', id: 'luy', at: bad }]);
    expect(state.lands).toHaveLength(0);
    const at = cellOf(7, 7);
    run(state, 1, [
      { act: 'build', id: 'go', at: [at] },
      { act: 'build', id: 'choi', at: [at] },
      { act: 'build', id: 'choi', at: [at] },
    ]);
    expect(state.towers).toHaveLength(1);
    expect(state.lands).toHaveLength(1);
  });

  it('lets only so many of a kind stand, more with each rank', () => {
    const state = rich();
    state.ups.choi = 1;
    const most = mostOf(state, 'choi');
    const spots = Array.from({ length: most + 1 }, (_, i) => cellOf(6, i + 1));
    const last = spots[most] as number;
    expect(run(state, 1, [{ act: 'build', id: 'choi', at: spots }])).toContainEqual({ kind: 'no' });
    expect(state.towers).toHaveLength(most);
    const { cash } = state;
    run(state, 1, [{ act: 'build', id: 'choi', at: [last] }]);
    expect(state.cash).toBe(cash);
    run(state, 1, [
      { act: 'raze', at: spots[0] as number },
      { act: 'build', id: 'choi', at: [last] },
    ]);
    expect(state.towers.map((tower) => tower.at)).toContain(last);
    run(state, 1, [
      { act: 'buy', id: 'choi' },
      { act: 'build', id: 'choi', at: [spots[0] as number] },
    ]);
    expect(state.towers).toHaveLength(mostOf(state, 'choi'));
    expect(mostOf(state, 'choi')).toBeGreaterThan(most);
  });

  it('asks for the money, the skill and the day', () => {
    const state = newRun(1);
    run(state, 1, [
      { act: 'build', id: 'luy', at: [cellOf(7, 7)] },
      { act: 'buy', id: 'nhanh' },
    ]);
    expect(state.lands).toHaveLength(0);
    expect(state.ups.nhanh).toBe(0);
    state.cash = nodeCost(state, 'ren') - 1;
    expect(run(state, 1, [{ act: 'buy', id: 'ren' }])).toContainEqual({ kind: 'no' });
    state.cash = 1000;
    run(state, 1, [{ act: 'night' }, { act: 'buy', id: 'ren' }]);
    expect(state.ups.ren).toBe(0);
  });
});

describe('a run', () => {
  /** Lets the computer play until `done`. */
  function play(state: State, done: (state: State) => boolean, most = 60 * 60 * TICK_RATE) {
    const events: Event[] = [];
    for (let i = 0; i < most && !done(state); i++) {
      const inputs = state.phase === 'day' ? [plan(state)] : i % 8 === 0 ? aimAt(state) : [];
      step(state, inputs, (e) => events.push(e));
    }
    return events;
  }

  it('is won night by night, and moves on after the boss', () => {
    const state = newRun(3);
    const events = play(state, (s) => s.night > 10);
    expect(state.best).toBe(10);
    expect(scoreOf(state)).toBe(1000);
    expect(placeOf(state.night).name).toBe('Bến Hoàng Giang');
    expect(events.some((e) => e.kind === 'moved')).toBe(true);
    expect(state.towers).toHaveLength(0);
    expect(JSON.stringify(state).length).toBeLessThan(50_000);
  });

  it('keeps the money of a night that was lost, and the night', () => {
    const state = newRun(3);
    run(state, 1, [{ act: 'aim', x: 0, y: 0 }]);
    const events = run(state, 200 * TICK_RATE, [{ act: 'night' }]);
    expect(events.some((e) => e.kind === 'fallen')).toBe(true);
    expect(state).toMatchObject({ phase: 'day', night: 1, best: 0, foes: [] });
    expect(state.hp).toBe(cityHp(state));
  });

  it('starts over with claws that stay', () => {
    const state = rich(31);
    run(state, 1, [{ act: 'rebirth' }]);
    expect(state.claws).toBe(clawsFor(30));
    expect(state).toMatchObject({ night: 1, lives: 1, best: 30 });
    expect(NODE_IDS.every((id) => state.ups[id] === 0)).toBe(true);
    state.claws = 1000;
    run(state, 1, [
      { act: 'perk', id: 'nho' },
      { act: 'perk', id: 'truoc' },
    ]);
    expect(state.night).toBe(6);
    // It moves the start only while nothing was done yet.
    state.night = 9;
    state.held = 8;
    run(state, 1, [{ act: 'perk', id: 'truoc' }]);
    expect(state.night).toBe(9);
    run(state, 1, [{ act: 'rebirth' }]);
    expect(state.lives).toBe(1);
  });

  it('plays the same on the server', () => {
    const game = new CitadelGame();
    const once = () => {
      const state = game.start(77);
      play(state, () => false, 2500);
      return JSON.stringify(state);
    };
    expect(once()).toBe(once());
  });

  it('pays wages for the time away', () => {
    const state = rich();
    goneFor(state, 3600);
    expect(state.away).toBeNull();
    state.wage = 1000;
    const { cash } = state;
    goneFor(state, 3600);
    expect(state.cash).toBeGreaterThan(cash);
    expect(state.away?.seconds).toBe(3600);
    run(state, 1, [{ act: 'back' }]);
    expect(state.away).toBeNull();
  });

  it('is hosted, and refuses what is no input', () => {
    const game = testGame(server.game, ['a']);
    game.send('a', 'play', { from: 0, to: 30, inputs: [[2, { act: 'night' }]] });
    expect(game.view('a')).toMatchObject({ state: { phase: 'night' } });
    for (const input of [
      { act: 'aim', x: -1, y: 0 },
      { act: 'build', id: 'x', at: [1] },
      { act: 'raze', at: W * H },
    ])
      expect(game.error('a', 'play', { from: 30, to: 31, inputs: [[30, input]] })).toBeTruthy();
    expect(ARM_IDS.length + BUILD_IDS.length + PERK_IDS.length).toBe(27);
    expect(middleOf(cellOf(4.2, 5.9))).toEqual({ x: 4.5, y: 5.5 });
    expect(plotFree(placeOf(1), cellOf(5, 5))).toBe(true);
    expect(buildCost(rich(), 'choi')).toBeGreaterThan(0);
  });
});
