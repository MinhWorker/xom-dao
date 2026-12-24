import { type Run, replay } from '@xomdao/solo';
import { describe, expect, it } from 'vitest';
import {
  CROP_IDS,
  CROPS,
  CUSTOMER_IDS,
  CUSTOMERS,
  FEASTS,
  ITEM_IDS,
  ITEMS,
  type Item,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  STATIONS,
} from './content.js';
import { jobOf, tap, yieldOf } from './farm.js';
import { cap, fameFor } from './house.js';
import { type Event, Input, type State } from './model.js';
import { decide, hands } from './player.js';
import { RiceGame } from './RiceGame.js';
import { goldFor, goneFor, newRun, step } from './rules.js';
import { deliver, orderWorth, quote, sell } from './trade.js';
import { landCost } from './tree.js';
import { FIELD } from './tuning.js';
import { build, haltOf, hire, post, sizeOf } from './works.js';

const quiet = () => {};
const run = (state: State, seconds: number, inputs: Input[] = []) => {
  const events: Event[] = [];
  for (let i = 0; i < seconds * 10; i++) step(state, i ? [] : inputs, (e) => events.push(e));
  return events;
};
/** A farm that owns and knows enough to try things on. */
const rich = (level = 10) => {
  const state = newRun(1);
  Object.assign(state, { cash: 1e7, level, fame: fameFor(level), next: 1e9 });
  return state;
};

/** The same with all that leads to a kitchen: more land, a yard and a mill. */
const grown = (level = 10) => {
  const state = rich(level);
  step(state, [{ act: 'land' }], quiet);
  build(state, 'san-phoi', quiet);
  build(state, 'nha-xay', quiet);
  return state;
};

describe('content', () => {
  it('can make every good before any customer or feast asks for it', () => {
    const makes = (item: Item) =>
      Math.min(
        ...CROP_IDS.filter((c) => CROPS[c].item === item).map((c) => CROPS[c].level),
        ...RECIPE_IDS.filter((r) => item in RECIPES[r].makes).map((r) => RECIPES[r].level),
        item === 'rom' ? 1 : Number.POSITIVE_INFINITY,
      );
    for (const id of ITEM_IDS) expect(makes(id), id).toBeLessThanOrEqual(14);
    for (const r of RECIPE_IDS) {
      const recipe: Recipe = RECIPES[r];
      expect(recipe.level, r).toBeGreaterThanOrEqual(STATIONS[recipe.station].level);
      for (const item of Object.keys(recipe.takes) as Item[])
        expect(makes(item), `${r} takes ${item}`).toBeLessThanOrEqual(recipe.level);
    }
    for (const c of CUSTOMER_IDS)
      expect(Math.min(...CUSTOMERS[c].wants.map(makes)), c).toBeLessThanOrEqual(CUSTOMERS[c].level);
    for (const feast of FEASTS) expect(feast.wants.length).toBeGreaterThan(2);
  });

  it('makes every recipe worth more than what goes in', () => {
    for (const r of RECIPE_IDS) {
      const recipe: Recipe = RECIPES[r];
      const value = (bag: Recipe['takes']) =>
        (Object.entries(bag) as [Item, number][]).reduce((s, [i, n]) => s + ITEMS[i].price * n, 0);
      expect(value(recipe.makes), r).toBeGreaterThan(value(recipe.takes) + recipe.cost);
    }
  });
});

describe('the fields', () => {
  it('go from bare ground to a harvest by hand', () => {
    const state = newRun(1);
    for (let i = 0; i < 3; i++) tap(state, 0, quiet);
    expect(state.plots[0]?.stage).toBe('ready');
    for (let i = 0; i < 2; i++) tap(state, 0, quiet);
    expect(state.plots[0]?.stage).toBe('grow');
    for (let s = 0; s < 120 && state.plots[0]?.stage !== 'ripe'; s++) {
      if (jobOf(state.plots[0] as State['plots'][number]) === 'tuoi') tap(state, 0, quiet);
      run(state, 1);
    }
    for (let i = 0; i < 3; i++) tap(state, 0, quiet);
    expect(state.store['lua-te']).toBeGreaterThan(3);
    expect(state.store.rom).toBeGreaterThan(0);
    expect(state.plots[0]?.stage).toBe('bare');
  });

  it('tire of one crop, less of two, and recover with beans', () => {
    const sow = (crop: 'te' | 'nep' | 'dau') => {
      const state = rich();
      const plot = state.plots[0] as State['plots'][number];
      Object.assign(plot, { stage: 'ready', crop: 'te', plan: crop, soil: 60 });
      for (let i = 0; i < 2; i++) tap(state, 0, quiet);
      return plot.soil;
    };
    expect(sow('te')).toBe(60 - FIELD.tired);
    expect(sow('nep')).toBe(60 - FIELD.rotated);
    expect(sow('dau')).toBe(60 + FIELD.beans);
    const plot = { ...(rich().plots[0] as State['plots'][number]), crop: 'te' as const };
    expect(yieldOf(rich(), { ...plot, soil: 100 })).toBeGreaterThan(
      yieldOf(rich(), { ...plot, soil: 20 }) * 1.7,
    );
  });

  it('are worked by the crew, unless told to leave a job', () => {
    const state = grown();
    hire(state, quiet);
    state.duties.gieo = false;
    run(state, 60);
    expect(state.plots.every((p) => p.stage === 'ready')).toBe(true);
    state.duties.gieo = true;
    run(state, 40);
    expect(state.plots.some((p) => p.stage === 'grow' || p.stage === 'ripe')).toBe(true);
  });

  it('always have a crop that costs nothing to sow', () => {
    expect(CROPS.te.seed).toBe(0);
  });
});

describe('the drones', () => {
  const fly = (ups: State['ups']) => {
    const state = rich();
    Object.assign(state.ups, { drone: 1, ...ups });
    return state;
  };
  const jobs = (events: Event[]) =>
    new Set(events.flatMap((e) => (e.kind === 'done' ? [e.job] : [])));

  it('only water at first', () => {
    const state = fly({});
    for (const plot of state.plots) plot.water = 0;
    Object.assign(state.plots[0] as object, { stage: 'grow', crop: 'te' });
    expect(jobs(run(state, 10))).toEqual(new Set(['tuoi']));
    expect(state.drones).toMatchObject([{ plot: -1 }]);
  });

  it('do every job of the field once they have all the tools', () => {
    const state = fly({ 'drone-sau': 1, 'drone-gieo': 1, 'drone-gat': 1, 'drone-cay': 1 });
    state.weather = 'han';
    state.ahead = ['han', 'han', 'han'];
    Object.assign(state.plots[0] as object, { stage: 'grow', crop: 'te', pest: true });
    const events = run(state, 240);
    expect(jobs(events)).toEqual(new Set(['cay', 'gieo', 'tuoi', 'sau', 'gat']));
    expect(events.some((e) => e.kind === 'work' && e.by === 'tay')).toBe(false);
  });

  it('leave alone what the player keeps from the crew', () => {
    const state = fly({ 'drone-cay': 1 });
    state.duties.cay = false;
    expect(jobs(run(state, 20)).size).toBe(0);
  });

  it('tap crops without rest at the end of the branch', () => {
    const grow = (care: number) => {
      const state = fly({ 'drone-canh': 8, 'drone-cham': care });
      for (const plot of state.plots)
        Object.assign(plot, { stage: 'grow', crop: 'te', water: 100 });
      const taps = run(state, 5).filter((e) => e.kind === 'work' && e.job === 'cham').length;
      return { taps, grown: state.plots.reduce((sum, p) => sum + p.grown, 0) };
    };
    expect(grow(0).taps).toBe(0);
    expect(grow(1).taps).toBeGreaterThan(18);
    expect(grow(1).grown).toBeGreaterThan(grow(0).grown);
    expect(grow(3).grown).toBeGreaterThan(grow(1).grown);
  });

  it('never crowd a plot, nor keep the crew from one', () => {
    const state = fly({ kho: 6, drone: 4, 'drone-canh': 8, 'drone-cham': 1 });
    state.crew = 2;
    state.hands = [
      { plot: -1, walk: 0 },
      { plot: -1, walk: 0 },
    ];
    for (let i = 0; i < 6000; i++) {
      step(state, [], quiet);
      const at = state.drones.map((d) => d.plot).filter((plot) => plot >= 0);
      expect(new Set(at).size).toBe(at.length);
    }
    expect(state.counts.gat).toBeGreaterThan(100);
  });
});

describe('the workshops', () => {
  it('need goods, somebody to work, and room in the store', () => {
    const state = grown();
    expect(haltOf(state, 'nha-xay')).toBe('takes');
    state.store['thoc-te'] = 10;
    expect(haltOf(state, 'nha-xay')).toBe('crew');
    run(state, 20);
    expect(state.store['gao-te']).toBe(0);
    hire(state, quiet);
    post(state, 'nha-xay', 1, quiet);
    run(state, 20);
    expect(state.store['gao-te']).toBe(6);
    expect(state.store['thoc-te']).toBe(0);
    Object.assign(state.store, { 'thoc-te': 10, 'gao-te': cap(state) });
    expect(haltOf(state, 'nha-xay')).toBe('full');
  });

  it('dry nothing in the rain without the kiln', () => {
    const state = rich();
    build(state, 'san-phoi', quiet);
    state.store['lua-te'] = 5;
    state.weather = 'mua';
    run(state, 10);
    expect(state.store['thoc-te']).toBe(0);
    state.ups.say = 1;
    run(state, 9);
    expect(state.store['thoc-te']).toBe(5);
  });

  it('make small batches when there is not enough for a large one', () => {
    const state = grown();
    Object.assign(state.works['nha-xay'] ?? {}, { level: 8, crew: 1 });
    expect(sizeOf(8)).toBe(4);
    state.store['thoc-te'] = 10;
    run(state, 10);
    expect(state.store['gao-te']).toBe(6);
  });

  it('never lose anyone moved between the fields and the workshops', () => {
    const state = grown();
    build(state, 'bep', quiet);
    for (let i = 0; i < 5; i++) hire(state, quiet);
    for (let i = 0; i < 9; i++) post(state, 'bep', 1, quiet);
    expect(state.works.bep?.crew).toBe(3);
    post(state, 'bep', -1, quiet);
    expect(state.hands.length + (state.works.bep?.crew ?? 0)).toBe(state.crew);
  });
});

describe('selling', () => {
  it('sags with each sale and quotes what it pays', () => {
    const state = rich(1);
    state.store['gao-te'] = 60;
    const { cash } = quote(state, 'gao-te', 30);
    const before = state.cash;
    sell(state, 'gao-te', 30, false, quiet);
    expect(state.cash - before).toBeCloseTo(cash, 6);
    expect(quote(state, 'gao-te', 30).cash).toBeLessThan(cash);
    let one = 0;
    const other = rich(1);
    other.store['gao-te'] = 30;
    for (let i = 0; i < 30; i++) {
      one += quote(other, 'gao-te', 1).cash;
      sell(other, 'gao-te', 1, false, quiet);
    }
    expect(one).toBeCloseTo(cash, 4);
  });

  it('delivers an order only in full, for cash, fame and a friend', () => {
    const state = rich(2);
    state.orders = [
      { id: 7, from: 'tiem-gao', wants: { 'gao-te': 5 }, cash: 90, fame: 8, left: 50, wait: 50 },
    ];
    state.store['gao-te'] = 4;
    const { cash, fame } = state;
    deliver(state, 7, quiet);
    expect(state.cash).toBe(cash);
    state.store['gao-te'] = 6;
    deliver(state, 7, quiet);
    expect(state).toMatchObject({
      cash: cash + 90,
      fame: fame + 8,
      orders: [],
      loyal: { 'tiem-gao': 1 },
    });
    expect(state.store['gao-te']).toBe(1);
  });

  it('asks for more at every level', () => {
    for (let level = 1; level < 25; level++)
      expect(orderWorth(level + 1)).toBeGreaterThan(orderWorth(level));
  });
});

describe('the family', () => {
  it('hands the land on for gold and keeps its name and perks', () => {
    const state = rich(12);
    state.allFame = state.fame;
    state.perks = { dat: 2, ruong: 1 };
    state.gold = 1;
    const gold = goldFor(state);
    const fame = state.allFame;
    expect(gold).toBeGreaterThan(1);
    step(state, [{ act: 'heir' }], quiet);
    expect(state).toMatchObject({
      level: 1,
      born: 2,
      gold: gold + 1,
      allFame: fame,
      perks: { dat: 2 },
    });
    expect(state.plots).toHaveLength(FIELD.start + 2);
    expect(landCost(state)).toBe(FIELD.cost);
  });

  it('earns a share while the player is away, for so many hours at most', () => {
    const state = rich();
    state.income = 10;
    const before = state.cash;
    goneFor(state, 30);
    expect(state.away).toBeNull();
    goneFor(state, 3600);
    expect(state.cash - before).toBeCloseTo(9000);
    const day = rich();
    day.income = 10;
    goneFor(day, 86400);
    expect(day.away?.cash).toBeCloseTo(8 * 9000);
  });
});

describe('a run', () => {
  it('is the same for the browser and the server, whatever the batches', () => {
    const game = new RiceGame();
    const start = (): Run<State> => ({ seed: 5, tick: 0, state: game.start(5) });
    const [mine, theirs] = [start(), start()];
    const inputs: [number, Input][] = [];
    for (let tick = 0; tick < 9000; tick++) {
      const now =
        tick % 5 ? [] : [...hands(mine.state, 1), ...(tick % 10 ? [] : decide(mine.state))];
      for (const input of now) inputs.push([tick, Input.parse(input)]);
      replay(game, mine, { to: tick + 1, inputs: now.map((input) => [tick, input]) });
    }
    for (let to = 700; theirs.tick < 9000; to += 700) {
      theirs.state = JSON.parse(JSON.stringify(theirs.state));
      replay(game, theirs, { to: Math.min(to, 9000), inputs });
    }
    expect(theirs.state).toEqual(mine.state);
    expect(mine.state.level).toBeGreaterThan(4);
    expect(JSON.stringify(mine.state).length).toBeLessThan(20_000);
    expect(Object.values(mine.state.store).every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
    expect(game.score(mine.state)).toBe(mine.state.allFame);
  });
});
