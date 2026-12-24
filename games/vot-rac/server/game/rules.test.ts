import { describe, expect, it } from 'vitest';
import { layoutOf } from './bays.js';
import { BAYS, CREATURES, FINDS, HULLS, LETTERS, TRASH, UPGRADE_IDS } from './content.js';
import { cleanOf, costOf, holdOf, hullOf, income, seaOf, topOf } from './economy.js';
import type { Event, Input, State } from './model.js';
import { shop, steer } from './player.js';
import { goneFor, newRun, step } from './rules.js';
import { SweepGame } from './SweepGame.js';
import { isGone, newSea, sizeOf, take } from './sea.js';

const act = (state: State, ...inputs: Input[]) => {
  const events: Event[] = [];
  step(state, inputs, (e) => events.push(e));
  return events;
};
/** Goes on for some seconds, or until `done`; the computer steers if asked to. */
function play(state: State, seconds: number, how: { bot?: boolean; done?: () => boolean } = {}) {
  const events: Event[] = [];
  for (let i = 0; i < seconds * 30 && !how.done?.(); i++) {
    const inputs = how.bot && i % 4 === 0 ? steer(state) : [];
    const wish = how.bot && i % 30 === 0 ? shop(state) : null;
    step(state, wish ? [...inputs, wish] : inputs, (e) => events.push(e));
  }
  return events;
}
const kinds = (events: Event[]) => new Set(events.map(({ kind }) => kind));
/** Puts the boat over a place. */
const place = (state: State, x: number, y: number) =>
  Object.assign(state.boat, { x, y, vx: 0, vy: 0, px: 0, py: 0 });
/** Takes pieces, none of them near `keep`, until this share of the bay is clean. */
function sweep(state: State, share: number) {
  const { n } = layoutOf(state.bay);
  for (let i = n - 1; i >= 0 && cleanOf(state, state.bay) < share; i--)
    if (!isGone(seaOf(state), i)) take(state, i);
}
const far = (state: State, bay: number) => {
  while (state.seas.length <= bay) state.seas.push(newSea(state.seas.length));
  state.reached = bay;
  return act(state, { act: 'sail', bay });
};

describe('content', () => {
  it('has four creatures and four finds for each bay, and a letter', () => {
    expect(CREATURES).toHaveLength(BAYS.length * 4);
    expect(FINDS).toHaveLength(BAYS.length * 4);
    expect(LETTERS).toHaveLength(BAYS.length);
  });

  it('holds nothing in a bay that no boat can ever take', () => {
    for (let bay = 0; bay < 8; bay++) {
      const layout = layoutOf(bay);
      const sizes = Array.from({ length: layout.n }, (_, i) => sizeOf(layout, i));
      expect(sizes.filter((size) => size >= HULLS.length)).toEqual([]);
      const light = sizes.filter((size) => size <= Math.min(HULLS.length - 1, bay));
      expect(light.length / layout.n).toBeGreaterThan(0.4);
    }
  });

  it('lays every piece of a bay on the water', () => {
    const { x, y, n, rocks, r } = layoutOf(1);
    const astray: number[] = [];
    for (let i = 0; i < n; i++) {
      const [px, py] = [x[i] ?? 0, y[i] ?? 0];
      const ashore = rocks.some((rock) => Math.hypot(px - rock.x, py - rock.y) <= rock.r * 0.9);
      if (ashore || Math.hypot(px, py) > r) astray.push(i);
    }
    expect(n).toBeGreaterThan(0);
    expect(astray).toEqual([]);
  });
});

describe('the boat', () => {
  it('goes where it is steered and stops when let go', () => {
    const state = newRun(1);
    const { y } = state.boat;
    act(state, { act: 'go', x: 0, y: 8 });
    play(state, 1);
    expect(state.boat.y).toBeGreaterThan(y + 3);
    act(state, { act: 'go', x: 0, y: 0 });
    play(state, 4);
    expect(Math.hypot(state.boat.vx, state.boat.vy)).toBeLessThan(0.1);
  });

  it('takes what is light enough, up to its hold, and no more', () => {
    const state = newRun(1);
    const events = play(state, 90, { bot: true, done: () => state.hold >= holdOf(state) });
    expect(kinds(events)).toContain('full');
    const layout = layoutOf(0);
    for (const event of events) if (event.kind === 'take') expect(sizeOf(layout, event.i)).toBe(0);
    const left = seaOf(state).left;
    act(state, { act: 'go', x: 0, y: 0 });
    play(state, 2);
    expect(seaOf(state).left).toBe(left);
  });

  it('sells at the raft what it holds', () => {
    const state = newRun(1);
    state.hold = 100;
    const events = play(state, 3);
    expect(state.hold).toBe(0);
    const cash = events.reduce((sum, e) => sum + (e.kind === 'sell' ? e.cash : 0), 0);
    expect(cash).toBeGreaterThan(0);
    expect(state.cash).toBeCloseTo(cash);
  });

  it('goes slowly over what is too large to take, and says which', () => {
    const state = newRun(1);
    const layout = layoutOf(0);
    const big = Array.from({ length: layout.n }, (_, i) => i).find((i) => sizeOf(layout, i) >= 2);
    if (big === undefined) throw new Error('no large piece in the first bay');
    place(state, (layout.x[big] ?? 0) - 6, layout.y[big] ?? 0);
    act(state, { act: 'go', x: 8, y: 0 });
    const events = play(state, 3);
    const bump = events.find((e) => e.kind === 'bump' && e.i >= 0);
    expect(bump?.kind === 'bump' && sizeOf(layout, bump.i)).toBeGreaterThan(state.hull);
    expect(isGone(seaOf(state), big)).toBe(false);
  });
});

describe('the whirl', () => {
  it('waits for its charge, then takes far more than the hold has room for', () => {
    const state = newRun(1);
    expect(kinds(act(state, { act: 'swirl' }))).not.toContain('swirl');
    state.charge = 1;
    const layout = layoutOf(0);
    const thick = Array.from({ length: layout.n }, (_, i) => i).find(
      (i) => sizeOf(layout, i) === 1,
    );
    place(state, layout.x[thick ?? 0] ?? 0, layout.y[thick ?? 0] ?? 0);
    const before = seaOf(state).left;
    expect(kinds(act(state, { act: 'swirl' }))).toContain('swirl');
    play(state, 4);
    expect(before - seaOf(state).left).toBeGreaterThan(5);
    expect(state.charge).toBeLessThan(1);
  });
});

describe('the yard', () => {
  it('sells upgrades and hulls for what they cost, and nothing on credit', () => {
    const state = newRun(1);
    expect(kinds(act(state, { act: 'buy', id: 'pull' }))).toContain('no');
    state.cash = 1e6;
    for (const id of UPGRADE_IDS) {
      const cost = costOf(state, id);
      const { cash } = state;
      act(state, { act: 'buy', id });
      expect(state.ups[id]).toBe(1);
      expect(cash - state.cash).toBeCloseTo(cost);
    }
    expect(state.fleet).toHaveLength(1);
    for (let i = 0; i < 30; i++) act(state, { act: 'buy', id: 'pull' });
    expect(state.ups.pull).toBe(topOf(state, 'pull'));
    const top = topOf(state, 'pull');
    state.cash = 1e6;
    act(state, { act: 'hull' });
    expect(hullOf(state)).toBe(HULLS[1]);
    expect(topOf(state, 'pull')).toBeGreaterThan(top);
  });
});

describe('a bay', () => {
  it('brings its creatures back and opens the next as it gets clean', () => {
    const state = newRun(1);
    sweep(state, 0.46);
    expect(play(state, 0.2).filter(({ kind }) => kind === 'return')).toHaveLength(2);
    expect(state.reached).toBe(0);
    sweep(state, 0.71);
    expect(kinds(play(state, 0.2))).toContain('open');
    expect(state.reached).toBe(1);
    expect(act(state, { act: 'sail', bay: 1 }).at(-1)).toMatchObject({ kind: 'sailed', bay: 1 });
  });

  it('is finished by the tide when next to nothing is left', () => {
    const state = newRun(1);
    sweep(state, 2);
    const last = newRun(1);
    const { n } = layoutOf(0);
    for (let i = 0; i < n - 20; i++) take(last, i);
    const events = play(last, 0.2);
    const clear = events.find(({ kind }) => kind === 'clear');
    expect(clear).toMatchObject({ bay: 0 });
    expect(seaOf(last)).toMatchObject({ done: true, back: 4 });
    expect(cleanOf(last, 0)).toBe(1);
    // Those who come to see it pay.
    expect(income(last)).toBeGreaterThan(0);
  });

  it('gives up its finds, nets and letter to a boat that stops there', () => {
    const state = newRun(1);
    sweep(state, 2);
    play(state, 0.1);
    const { finds, nets } = layoutOf(0);
    for (const { x, y } of [...finds, ...nets]) {
      place(state, x, y);
      play(state, 3.5);
    }
    expect(seaOf(state).finds).toBe(15);
    expect(seaOf(state).nets).toBe(2 ** nets.length - 1);
    expect(state.friend).toBeGreaterThan(0);
  });

  it('does not open farther ones by asking', () => {
    const state = newRun(1);
    act(state, { act: 'sail', bay: 4 });
    expect(state.bay).toBe(0);
  });
});

describe('the letters', () => {
  it('end on the raft, once', () => {
    const state = newRun(1);
    far(state, 5);
    expect(kinds(play(state, 0.5))).not.toContain('meet');
    seaOf(state).letter = true;
    expect(kinds(play(state, 0.5))).toContain('meet');
    expect(kinds(play(state, 0.5))).not.toContain('meet');
  });
});

describe('a run', () => {
  it('is played by the computer to the second bay in minutes', () => {
    const state = newRun(4);
    play(state, 600, { bot: true, done: () => state.bay === 1 });
    expect(state.bay).toBe(1);
    expect(state.hull).toBeGreaterThan(0);
    expect(new SweepGame().score(state)).toBe(Math.floor(state.kg));
  }, 20_000);

  it('plays out the same from the same inputs, also through a save', () => {
    const [a, b] = [newRun(9), newRun(9)];
    play(a, 40, { bot: true });
    play(b, 20, { bot: true });
    const c = JSON.parse(JSON.stringify(b)) as State;
    play(c, 20, { bot: true });
    expect(c).toEqual(a);
  });

  it('keeps a save small, even far out', () => {
    const state = newRun(1);
    far(state, 12);
    expect(JSON.stringify(state).length).toBeLessThan(40_000);
  });

  it('earns while away only from what is clean, and up to a limit', () => {
    const state = newRun(1);
    goneFor(state, 3600);
    expect(state.away).toBeNull();
    sweep(state, 2);
    play(state, 0.1);
    const { cash } = state;
    goneFor(state, 3600);
    const hour = state.cash - cash;
    expect(hour).toBeGreaterThan(0);
    goneFor(state, 1e7);
    expect(state.cash - cash - hour).toBeCloseTo(hour * 8);
    act(state, { act: 'back' });
    expect(state.away).toBeNull();
  });
});

it('weighs every kind of trash more than the lighter ones', () => {
  for (const { kg, size } of TRASH)
    for (const other of TRASH) if (other.size < size) expect(other.kg).toBeLessThan(kg);
});
