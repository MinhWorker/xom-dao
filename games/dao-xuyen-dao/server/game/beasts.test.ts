import { describe, expect, it } from 'vitest';
import { beastAt, beastHp, hurtBeast, moveBeasts } from './beasts.js';
import { BEASTS, K, LAYERS } from './content.js';
import { DigGame } from './DigGame.js';
import { priceShare, TOPS, worth } from './economy.js';
import { at, kindAt } from './ground.js';
import { type Beast, type Dive, DOWN, type Event, type State } from './model.js';
import { newRun, step } from './rules.js';
import { BEAST, WIDTH } from './tuning.js';

const quiet = () => {};

/** A dive in a layer of plain soil, with one beast of the layer where it is put. */
function meet(layer: number, x: number, dy: number) {
  const state = newRun(5);
  state.reached = layer;
  step(state, [{ act: 'dive', from: layer }], quiet);
  const { dive } = state;
  if (!dive) throw new Error('no dive');
  const top = TOPS[layer] ?? 0;
  for (let y = top; y < top + 14; y++)
    for (let cx = 0; cx < WIDTH; cx++) dive.cells[at(dive, cx, y)] = K.soil;
  const y = top + dy;
  const beast: Beast = {
    ...{ kind: layer, x, y, fx: x, fy: y, go: 1, swing: 0, hurt: 0, aim: -1, ate: 0 },
    ...{ belly: 0, scared: 0, ball: 0, rest: 0, chew: 0, body: [] },
  };
  dive.beasts = [beast];
  dive.strikes = 1;
  return { state, dive, beast, top };
}
/** Only the beasts go on: the digger stands where it is. */
function pass(state: State, dive: Dive, ticks: number, until: (e: Event) => boolean = () => false) {
  const events: Event[] = [];
  for (let i = 0; i < ticks && !events.some(until); i++) {
    dive.time++;
    moveBeasts(state, dive, (e) => events.push(e));
  }
  return events;
}

describe('the beasts', () => {
  it('live in every layer above the core, one kind in each', () => {
    expect(BEASTS).toHaveLength(LAYERS.length - 1);
    for (const layer of BEASTS.keys()) {
      const state = newRun(3);
      state.reached = layer;
      step(state, [{ act: 'dive', from: layer }], quiet);
      const kinds = state.dive?.beasts.map((b) => b.kind) ?? [];
      expect(kinds).toContain(layer);
    }
  });

  it('burrow to an ore, eat it, and give it back with more when struck down', () => {
    const { state, dive, beast, top } = meet(0, 2, 5);
    dive.cells[at(dive, 5, top + 6)] = K.oreB;
    const events = pass(state, dive, 1500, (e) => e.kind === 'ate');
    expect(events.at(-1)).toMatchObject({ kind: 'ate', what: K.oreB, x: 5, y: top + 6 });
    expect(kindAt(dive, 5, top + 6)).toBe(K.open);
    expect(beast.belly).toBeCloseTo(worth(state, 0, K.oreB) * BEAST.fattens);

    const slain: Event[] = [];
    hurtBeast(state, dive, beast, beastHp(state, beast), 'hand', (e) => slain.push(e));
    expect(slain[0]).toMatchObject({ kind: 'slain', star: 1 });
    expect(dive.beasts).toHaveLength(0);
    expect(dive.cash).toBeGreaterThan(worth(state, 0, K.oreB));
  });

  it('leave for good once they are full', () => {
    const { state, dive, beast } = meet(0, 3, 5);
    beast.ate = BEASTS[0]?.belly ?? 0;
    beast.belly = 50;
    const events = pass(state, dive, 1500, (e) => e.kind === 'gone');
    expect(events.at(-1)).toMatchObject({ kind: 'gone', cash: 50 });
    expect(dive.beasts).toHaveLength(0);
  });

  it('bite into the bag of a digger they touch, and carry the cash', () => {
    const { state, dive, beast } = meet(4, 6, 0);
    dive.cash = 1000;
    const events = pass(state, dive, 5);
    expect(events[0]).toMatchObject({ kind: 'bite', cash: 1000 * BEAST.steals });
    expect(dive.cash).toBeCloseTo(800);
    expect(beast.belly).toBeCloseTo(200);
    expect(beast.scared).toBeGreaterThan(0);
  });

  it('are struck like ground when the digger comes on one in the open', () => {
    const { state, dive, beast } = meet(0, 6, 0);
    dive.cells[at(dive, 6, 0)] = K.open;
    const { x, y } = dive.digger;
    const events: Event[] = [];
    for (let i = 0; i < 20 && !events.some((e) => e.kind === 'hurt'); i++)
      step(state, i ? [] : [{ act: 'go', way: DOWN }], (e) => events.push(e));
    expect(events.some((e) => e.kind === 'hurt')).toBe(true);
    expect(beast.hurt).toBeGreaterThan(0);
    expect([dive.digger.x, dive.digger.y]).toEqual([x, y]);
  });

  it('roll up when they are of the scaly kind, which only blasts get through', () => {
    const { state, dive, beast } = meet(3, 6, 5);
    hurtBeast(state, dive, beast, 1, 'hand', quiet);
    expect(beast.ball).toBeGreaterThan(0);
    const hurt = beast.hurt;
    hurtBeast(state, dive, beast, 1, 'hand', quiet);
    expect(beast.hurt - hurt).toBeCloseTo(BEAST.armour);
    hurtBeast(state, dive, beast, 1, 'blast', quiet);
    expect(beast.hurt - hurt).toBeCloseTo(BEAST.armour + 1);
  });

  it('are as long as their kind, and can be struck anywhere', () => {
    const { state, dive, beast } = meet(2, 6, 3);
    dive.cells[at(dive, 0, beast.y)] = K.oreA;
    pass(state, dive, 1000, (e) => e.kind === 'ate');
    expect(beast.body).toHaveLength((BEASTS[2]?.length ?? 0) - 1);
    const tail = beast.body.at(-1) ?? 0;
    expect(beastAt(dive, tail % WIDTH, dive.top + Math.floor(tail / WIDTH))).toBe(beast);
  });

  it('raise every price by the stars they earn', () => {
    const state = newRun(1);
    const before = priceShare(state);
    state.slain[0] = 10;
    state.slain[3] = 1;
    expect(priceShare(state) / before).toBeCloseTo(1 + 3 * BEAST.star);
  });

  it('come to a run saved before there were any', () => {
    const state = newRun(4);
    step(state, [{ act: 'dive', from: 0 }], quiet);
    const old = JSON.parse(JSON.stringify(state));
    delete old.slain;
    delete old.dive.beasts;
    const now = new DigGame().upgrade(old, 1);
    if (!now) throw new Error('dropped');
    for (let i = 0; i < 2000; i++) step(now, i ? [] : [{ act: 'go', way: DOWN }], quiet);
    expect(now.cash).toBeGreaterThan(0);
  });
});
