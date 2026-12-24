import { testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import server from '../index.js';
import { ARTIFACT_IDS, K, LAYERS, UPGRADE_IDS, UPGRADES } from './content.js';
import { coreHp, cost, HEART, income, metresAt, ROWS, scoreOf, TOPS } from './economy.js';
import { at, bottom, kindAt } from './ground.js';
import { type Dive, DOWN, type Event, type Input, type State } from './model.js';
import { dig, shop, station } from './player.js';
import { goneFor, newRun, step } from './rules.js';
import { WIDTH } from './tuning.js';

const quiet = () => {};
/** A run with a dive just begun from a layer. */
function diving(from = 0, change: (state: State) => void = quiet): { state: State; dive: Dive } {
  const state = newRun(7);
  state.reached = from;
  change(state);
  step(state, [{ act: 'dive', from }], quiet);
  if (!state.dive) throw new Error('no dive');
  return { state, dive: state.dive };
}
const put = (dive: Dive, x: number, y: number, kind: number) => {
  dive.cells[at(dive, x, y)] = kind;
};
function run(state: State, ticks: number, first: Input[] = []): Event[] {
  const events: Event[] = [];
  for (let i = 0; i < ticks; i++) step(state, i ? [] : first, (e) => events.push(e));
  return events;
}
const go = (way: number): Input => ({ act: 'go', way });

describe('Đào Xuyên Đảo', () => {
  it('digs down, sells the haul when the lamp is out, and keeps the record', () => {
    const { state } = diving();
    const events = run(state, 60 * 60, [go(DOWN)]);
    expect(state.phase).toBe('camp');
    expect(events.some((e) => e.kind === 'up' && e.dark)).toBe(true);
    expect(state.cash).toBeGreaterThan(0);
    expect(state.tale?.record).toBe(true);
    expect(scoreOf(state)).toBe(Math.floor(metresAt(state.deepest)));
  });

  it('gives the same run for the same seed and inputs', () => {
    const play = () => {
      const state = newRun(99);
      for (let i = 0; i < 9000; i++) {
        const shopping = i % 30 === 0 ? (shop(state) ?? { act: 'dive' as const, from: 0 }) : null;
        const inputs = state.dive ? dig(state, state.dive) : shopping ? [shopping] : [];
        step(state, inputs, quiet);
      }
      return JSON.stringify(state);
    };
    const first = play();
    expect(play()).toBe(first);
    expect(first.length).toBeLessThan(50_000);
    expect(first).not.toContain('null,null');
  });

  it('lets no lamp burn before the digger is sent off', () => {
    const { state, dive } = diving();
    run(state, 100);
    expect(dive.lamp).toBe(dive.full);
  });

  it('goes round a slant by turns', () => {
    const { state, dive } = diving(0, (s) => {
      s.ups.tool = 20;
    });
    run(state, 120, [go(4)]);
    expect(dive.digger.x).toBeGreaterThan(7);
    expect(dive.digger.y).toBeGreaterThan(1);
  });

  it('breaks a whole patch of one crystal, each dearer than the last', () => {
    const { state, dive } = diving(5, (s) => {
      s.ups.tool = 26;
    });
    const row = TOPS[5] ?? 0;
    for (let x = 0; x < WIDTH; x++) for (let y = row; y < row + 6; y++) put(dive, x, y, K.rock);
    for (let x = 4; x < 10; x++) put(dive, x, row, K.pink);
    put(dive, 10, row, K.lime);
    const events = run(state, 200, [go(DOWN)]);
    const pays = events.flatMap((e) =>
      e.kind === 'broke' && e.what === K.pink && e.y === row ? [e.cash] : [],
    );
    expect(pays).toHaveLength(6);
    expect(pays.at(-1)).toBeGreaterThan(pays[0] ?? 0);
    expect(kindAt(dive, 10, row)).toBe(K.lime);
  });

  it('sets off gas next to gas', () => {
    const { state, dive } = diving(3, (s) => {
      s.ups.tool = 14;
    });
    const row = TOPS[3] ?? 0;
    for (let x = 0; x < WIDTH; x++) for (let y = row; y < row + 5; y++) put(dive, x, y, K.soil);
    for (const x of [6, 7, 8, 9]) put(dive, x, row, K.gas);
    const events = run(state, 90, [go(DOWN)]);
    expect(events.filter((e) => e.kind === 'boom').length).toBeGreaterThanOrEqual(4);
    expect(kindAt(dive, 10, row)).toBe(K.open);
  });

  it('drops sand into what is dug out under it, but not onto the digger', () => {
    const { state, dive } = diving();
    for (let y = 0; y < 8; y++) for (let x = 0; x < WIDTH; x++) put(dive, x, y, K.rock);
    put(dive, 2, 3, K.sand);
    put(dive, 2, 4, K.open);
    put(dive, 2, 5, K.open);
    run(state, 30);
    expect(kindAt(dive, 2, 5)).toBe(K.sand);
    expect(kindAt(dive, 2, 3)).toBe(K.open);
  });

  it('burns oil in lava, or gives some with the phoenix feather', () => {
    for (const feather of [0, 1]) {
      const { state, dive } = diving(6, (s) => {
        if (feather) s.artifacts.lua = 1;
      });
      const row = TOPS[6] ?? 0;
      put(dive, 6, row, K.lava);
      const before = dive.lamp;
      run(state, 3, [go(DOWN)]);
      if (feather) expect(dive.lamp).toBeGreaterThan(before);
      else expect(dive.lamp).toBeLessThan(before - 60);
    }
  });

  it('refuses what cannot be paid for or is not reached yet', () => {
    const state = newRun(1);
    const no = run(state, 1, [{ act: 'buy', id: 'tool' }]);
    expect(no).toEqual([{ kind: 'no' }]);
    state.cash = 1e9;
    run(state, 1, [
      { act: 'buy', id: 'mole' },
      { act: 'rig', layer: 0 },
      { act: 'dive', from: 3 },
    ]);
    expect(state.ups.mole).toBe(0);
    expect(state.rigs[0]).toBe(0);
    expect(state.phase).toBe('camp');
    const price = cost(state, 'tool');
    run(state, 1, [{ act: 'buy', id: 'tool' }]);
    expect(state.cash).toBe(1e9 - price);
  });

  it('never sells an upgrade past its top', () => {
    const state = newRun(1);
    state.reached = 7;
    state.cash = 1e300;
    for (const id of UPGRADE_IDS) {
      for (let i = 0; i < UPGRADES[id].max + 3; i++) run(state, 1, [{ act: 'buy', id }]);
      expect(state.ups[id]).toBe(UPGRADES[id].max);
    }
    expect(Number.isFinite(state.cash)).toBe(true);
  });

  it('earns from rigs, also while away, up to eight hours', () => {
    const state = newRun(1);
    state.reached = 2;
    state.cash = 1e6;
    run(state, 1, [{ act: 'rig', layer: 1 }]);
    const rate = income(state);
    expect(rate).toBeGreaterThan(0);
    const before = state.cash;
    run(state, 600);
    expect(state.cash - before).toBeCloseTo(rate * 10, 3);
    goneFor(state, 30 * 3600);
    expect(state.away?.cash).toBeCloseTo(rate * 8 * 3600 * 0.5, 0);
  });

  it('offers artifacts when the core breaks, and climbs out on the next island', () => {
    const { state } = diving(7, (s) => {
      s.ups.tool = 34;
      s.relics = [1, 4];
    });
    state.core = coreHp(state) * 0.999;
    const events = run(state, 60 * 30, [go(DOWN)]);
    expect(events.some((e) => e.kind === 'through')).toBe(true);
    expect(state.phase).toBe('gift');
    expect(new Set(state.offer).size).toBe(3);
    const [, gift] = state.offer;
    run(state, 1, [{ act: 'gift', pick: 1 }]);
    expect(state).toMatchObject({ phase: 'camp', islands: 1, cash: 0, reached: 0, core: 0 });
    expect(gift && state.artifacts[gift]).toBe(1);
    expect(state.relics).toEqual(expect.arrayContaining([1, 4]));
    expect(scoreOf(state)).toBe(6_371_000);
  });

  it('plays on with every artifact at its top', () => {
    const { state } = diving(2, (s) => {
      for (const id of ARTIFACT_IDS) s.artifacts[id] = 3;
      s.ups.tool = 12;
      s.islands = 33;
    });
    for (let i = 0; i < 60 * 60 * 5 && state.dive; i++) step(state, dig(state, state.dive), quiet);
    expect(state.phase).not.toBe('dive');
    expect(Number.isFinite(state.cash)).toBe(true);
  });

  it('lays every layer whole, with a weak spot in each floor and the core in its place', () => {
    const { state, dive } = diving(0, (s) => {
      s.ups.tool = 60;
      s.ups.lamp = 10;
      s.ups.bomb = 5;
    });
    for (let i = 0; i < 60 * 300 && state.dive && bottom(dive) < ROWS; i++)
      step(state, i ? [] : [go(DOWN)], quiet);
    expect(bottom(dive)).toBe(ROWS);
    expect(dive.cells.every((kind) => Number.isInteger(kind))).toBe(true);
    expect(kindAt(dive, 6, HEART)).toBe(K.core);
  });

  it('gets a computer player through the first layers in a few minutes', () => {
    const state = newRun(5);
    for (let dives = 0; dives < 8; dives++) {
      for (let input = shop(state); input; input = shop(state)) step(state, [input], quiet);
      step(state, [{ act: 'dive', from: station(state, 1) }], quiet);
      while (state.dive) step(state, dig(state, state.dive), quiet);
    }
    expect(state.reached).toBeGreaterThanOrEqual(2);
  });

  it('is a solo Game to the server', () => {
    const game = testGame(server.game, ['a']);
    game.send('a', 'play', {
      from: 0,
      to: 300,
      inputs: [
        [0, { act: 'dive', from: 0 }],
        [1, go(DOWN)],
      ],
    });
    const view = game.view('a') as { tick: number; state: State };
    expect(view.tick).toBe(300);
    expect(view.state.dive?.digger.y).toBeGreaterThan(0);
  });

  it('counts metres down to the middle of the earth', () => {
    expect(metresAt(0)).toBe(0);
    LAYERS.slice(0, 7).forEach((layer, i) => {
      expect(metresAt(TOPS[i + 1] ?? 0)).toBeCloseTo(layer.floor, 6);
    });
    expect(metresAt(ROWS)).toBe(6_371_000);
  });
});
