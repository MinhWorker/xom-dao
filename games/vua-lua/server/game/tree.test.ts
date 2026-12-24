import { describe, expect, it } from 'vitest';
import { ITEM_IDS, type Item, NODE_IDS, type NodeId, TREE, UPGRADE_IDS } from './content.js';
import type { Event, Input, State } from './model.js';
import { decide, hands } from './player.js';
import { RiceGame } from './RiceGame.js';
import { newRun, step } from './rules.js';
import { isOpen, isPerk, lacksOf, moveOf, priceOf, rankOf, standingOf, topOf } from './tree.js';

const quiet = () => {};
const rich = (level: number) => {
  const state = newRun(1);
  return Object.assign(state, { cash: 1e12, gold: 1e6, level, next: 1e9 }) as State;
};
const buy = (state: State, id: NodeId) => {
  const before = rankOf(state, id);
  step(state, [moveOf(state, id)], quiet);
  return rankOf(state, id) > before;
};

describe('the tree of trades', () => {
  it('leads to every node from a trunk, without going round', () => {
    for (const id of NODE_IDS) {
      const way = new Set<NodeId>();
      for (let at: NodeId | null = id; at; at = TREE[at].needs?.[0] ?? null) {
        expect(way.has(at), id).toBe(false);
        way.add(at);
        const { needs, bough } = TREE[at];
        if (needs) {
          expect(TREE[needs[0]].bough).toBe(bough);
          expect(needs[1]).toBeLessThanOrEqual(topOf(rich(20), needs[0]));
        }
      }
    }
  });

  it('sells no node before what it grows from', () => {
    for (const id of NODE_IDS) {
      const { needs } = TREE[id];
      if (!needs) continue;
      const state = rich(20);
      expect(isOpen(state, id), id).toBe(false);
      expect(buy(state, id), id).toBe(false);
      while (rankOf(state, needs[0]) < needs[1]) {
        const root = TREE[needs[0]].needs;
        if (root && rankOf(state, root[0]) < root[1]) grow(state, root[0], root[1]);
        expect(buy(state, needs[0]), needs[0]).toBe(true);
      }
      expect(buy(state, id), id).toBe(true);
    }
  });

  it('keeps workshops for a family of their level', () => {
    const state = rich(1);
    expect(lacksOf(state, 'nha-xay').length).toBeGreaterThan(1);
    grow(state, 'san-phoi', 1);
    state.level = 1;
    expect(lacksOf(state, 'nha-xay').every((lack) => 'level' in lack)).toBe(true);
  });

  it('tells of the drones when the family is near their level', () => {
    expect(standingOf(rich(1), 'drone')).toBe('far');
    expect(standingOf(rich(5), 'drone')).toBe('next');
    expect(buy(rich(6), 'drone')).toBe(false);
    expect(standingOf(rich(7), 'drone')).toBe('ready');
  });

  it('can be bought to the last rank', () => {
    const state = rich(20);
    for (let round = 0; round < 40; round++) for (const id of NODE_IDS) buy(state, id);
    for (const id of NODE_IDS) expect(standingOf(state, id), id).toBe('full');
  });

  it('takes exactly the price', () => {
    const state = rich(20);
    const price = priceOf(state, 'liem');
    const events: Event[] = [];
    step(state, [moveOf(state, 'liem')], (e) => events.push(e));
    expect(events).toContainEqual(
      expect.objectContaining({ kind: 'bought', node: 'liem', cash: price }),
    );
  });
});

function grow(state: State, id: NodeId, rank: number) {
  const { needs } = TREE[id];
  if (needs && rankOf(state, needs[0]) < needs[1]) grow(state, needs[0], needs[1]);
  for (let i = 0; i < 20 && rankOf(state, id) < rank; i++) buy(state, id);
}

describe('farms from before the tree', () => {
  const game = new RiceGame();
  const old = () => {
    const state = rich(8);
    state.ups.gat = 1;
    state.works.bep = { ...(freshBep() as object) } as never;
    state.goal = 7;
    delete state.counts.nhanh;
    return JSON.parse(JSON.stringify(state)) as State;
  };
  const freshBep = () => {
    const state = rich(8);
    grow(state, 'bep', 1);
    return state.works.bep;
  };

  it('keep what they own and may go on with it', () => {
    const state = game.upgrade(old(), 1) as State;
    expect(rankOf(state, 'gat')).toBe(1);
    expect(rankOf(state, 'cay')).toBe(0);
    expect(standingOf(state, 'gat')).not.toBe('next');
    expect(buy(state, 'gat')).toBe(true);
    expect(rankOf(state, 'bep')).toBe(1);
    expect(buy(state, 'bep')).toBe(true);
    expect(buy(state, 'nha-xay')).toBe(false);
    expect(buy(state, 'san-phoi')).toBe(true);
    expect(buy(state, 'nha-xay')).toBe(true);
  });

  it('go on with the goal they were at', () => {
    const state = game.upgrade(old(), 1) as State;
    expect(state.goal).toBe(8);
    expect(state.counts.nhanh).toBeGreaterThan(0);
    expect((game.upgrade({ ...old(), goal: 3 }, 1) as State).goal).toBe(3);
  });

  it('get their drones later, whichever version they come from', () => {
    for (const version of [1, 2]) {
      const save = old() as Partial<State>;
      delete save.drones;
      const state = game.upgrade(save, version) as State;
      expect(state.drones).toEqual([]);
      expect(buy(state, 'drone')).toBe(true);
      expect(state.drones.length).toBe(1);
    }
    expect((game.upgrade({ ...old(), goal: 7 }, 2) as State).goal).toBe(7);
    expect(game.upgrade(old(), 0)).toBeNull();
  });

  it('know every upgrade of the tree', () => {
    for (const id of UPGRADE_IDS) expect(TREE[id]).toBeDefined();
    expect(NODE_IDS.filter(isPerk).every((id) => TREE[id].bough === 'goc')).toBe(true);
  });
});

/** What the events of one tick say has changed. */
function told(events: Event[]) {
  const goods = new Map<Item, number>();
  let cash = 0;
  let fame = 0;
  const add = (item: string, n: number) =>
    goods.set(item as Item, (goods.get(item as Item) ?? 0) + n);
  for (const e of events) {
    if (e.kind === 'reap') {
      add(e.item, e.count);
      add('rom', e.straw);
    } else if (e.kind === 'done') cash -= e.cash;
    else if (e.kind === 'feed') add('rom', -e.straw);
    else if (e.kind === 'begin') {
      cash -= e.cash;
      for (const [item, n] of Object.entries(e.takes)) add(item, -n);
    } else if (e.kind === 'made') for (const [item, n] of Object.entries(e.makes)) add(item, n);
    else if (e.kind === 'sold') {
      add(e.item, -e.count);
      cash += e.cash;
    } else if (e.kind === 'delivered') {
      for (const [item, n] of Object.entries(e.goods)) add(item, -n);
      cash += e.cash;
      fame += e.fame;
    } else if (e.kind === 'built' || e.kind === 'bought') cash -= e.cash;
    else if (e.kind === 'goal' || e.kind === 'gift') cash += e.cash;
  }
  return { goods, cash, fame };
}

describe('events', () => {
  it('tell of every change of goods, money and fame', () => {
    const state = newRun(5);
    for (let tick = 0; tick < 15_000; tick++) {
      const inputs: Input[] =
        tick % 5 === 0 ? [...hands(state, 1), ...(tick % 10 ? [] : decide(state))] : [];
      const before = { store: { ...state.store }, cash: state.cash, fame: state.fame };
      const events: Event[] = [];
      step(state, inputs, (e) => events.push(e));
      const { goods, cash, fame } = told(events);
      const by = Math.max(1, before.cash) * 1e-9 + 1e-6;
      if (Math.abs(state.cash - before.cash - cash) > by)
        expect.fail(
          `tick ${tick}: cash ${state.cash - before.cash}, told ${cash} by ${JSON.stringify(events)}`,
        );
      if (Math.abs(state.fame - before.fame - fame) > 1e-6)
        expect.fail(`tick ${tick}: fame ${state.fame - before.fame}, told ${fame}`);
      for (const item of ITEM_IDS)
        if (Math.abs(state.store[item] - before.store[item] - (goods.get(item) ?? 0)) > 1e-6)
          expect.fail(
            `tick ${tick}: ${item} ${state.store[item] - before.store[item]}, told ${JSON.stringify(events)}`,
          );
    }
    expect(state.level).toBeGreaterThan(6);
  }, 30_000);
});
