import { defineManifest, seededRng, testGame, turnRules } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { SoloRunner } from './client/runner.js';
import { type Batch, cos, type Run, random, replay, SoloGame, sin, soloServer } from './index.js';

interface State {
  rng: number;
  ticks: number;
  points: number;
}

/** Each press is worth a random number of points; the run lasts 100 ticks. */
class Toy extends SoloGame<State, { press: number }, unknown, string> {
  readonly inputSchema = z.object({ press: z.int() });
  start = (seed: number) => ({ rng: seed, ticks: 0, points: 0 });
  step(state: State, inputs: readonly { press: number }[], emit: (e: string) => void) {
    for (const { press } of inputs) {
      state.points += press + Math.floor(random(state) * 10);
      emit('press');
    }
    state.ticks++;
  }
  over = (state: State) => state.ticks >= 100;
  score = (state: State) => state.points;
  override stats = (state: State) => ({ points: state.points });
}

const manifest = defineManifest({
  id: 'toy',
  name: 'Toy',
  tagline: 'Toy.',
  minPlayers: 1,
  maxPlayers: 1,
  duration: { min: 1, max: 1 },
  status: 'wip',
  bots: false,
  island: 'nao-nhiet',
  focus: { x: 50, y: 50 },
});

const host = () => testGame(soloServer(manifest, new Toy()).game, ['a']);
const toy = new Toy();
const fresh = (seed = 5): Run<State> => ({ seed, tick: 0, state: toy.start(seed) });

describe('math', () => {
  it('follows the real sine and cosine', () => {
    for (let a = -7; a <= 7; a += 0.013) {
      expect(sin(a)).toBeCloseTo(Math.sin(a), 9);
      expect(cos(a)).toBeCloseTo(Math.cos(a), 9);
    }
  });

  it('draws the same numbers from the same seed', () => {
    const draws = (rng: number) => Array.from({ length: 5 }, () => random(state(rng)));
    const state = (rng: number) => ({ rng });
    expect(draws(3)).toEqual(draws(3));
    expect(random({ rng: 3 })).not.toBe(random({ rng: 4 }));
  });
});

describe('soloServer', () => {
  it('refuses a Game for more than one', () => {
    expect(() => soloServer({ ...manifest, maxPlayers: 2 }, toy)).toThrow('maxPlayers');
  });

  it('plays batches, skips what it already has and refuses a gap', () => {
    const game = host();
    const batch = { from: 0, to: 10, inputs: [[3, { press: 1 }]] };
    game.send('a', 'play', batch);
    const once = game.view('a');
    expect(once).toMatchObject({ tick: 10, state: { ticks: 10 } });
    game.send('a', 'play', batch);
    expect(game.view('a')).toEqual(once);
    expect(game.error('a', 'play', { from: 12, to: 20, inputs: [] })).toBeTruthy();
    expect(game.error('a', 'play', { from: 10, to: 20, inputs: [[4, { press: 1 }]] })).toBeTruthy();
  });

  it('settles the score at the end, and what there is when the player quits', () => {
    const over = host();
    over.send('a', 'play', { from: 0, to: 120, inputs: [[0, { press: 100 }]] });
    expect(over.result?.seats[0]?.score).toBeGreaterThanOrEqual(100);
    expect(over.result?.stats?.[0]).toMatchObject({ name: 'points' });
    const game = host();
    game.send('a', 'play', { from: 0, to: 5, inputs: [[0, { press: 7 }]] });
    game.send('a', 'quit', {});
    expect(game.result?.seats[0]?.score).toBeGreaterThanOrEqual(7);
  });

  it('plays the seed of the day when it is given one', () => {
    const rules = turnRules(soloServer(manifest, new Toy()).game);
    const start = { players: [{ id: 'a', name: 'A', bot: false }], options: undefined };
    const seeds = [1, 2].map((n) => rules.setup({ ...start, seed: 99 }, seededRng(n)).state.seed);
    expect(seeds).toEqual([99, 99]);
    expect(rules.setup(start, seededRng(1)).state.seed).not.toBe(99);
  });

  it('saves a run and goes on from it, after `resume`', () => {
    const { game } = soloServer(manifest, new Toy());
    const rules = turnRules(game);
    const players = [{ id: 'a', name: 'A', bot: false }];
    const rng = seededRng(1);
    const setup = (g: typeof rules, save?: unknown) =>
      g.setup(
        { players, options: undefined, save: save ? { data: save, awayMs: 90_000 } : null },
        rng,
      );
    const batch = { event: 'play', payload: { from: 0, to: 9, inputs: [[0, { press: 7 }]] } };
    const played = rules.applyMove(setup(rules), batch, 'a', rng);
    const save = rules.save?.(played);
    const data = JSON.parse(JSON.stringify(save?.data));
    expect(save?.score).toBeGreaterThanOrEqual(7);
    expect(setup(rules, data).state).toEqual(played.state);

    class Later extends Toy {
      override readonly saveVersion: number = 2;
      override upgrade(state: unknown, version: number) {
        return version === 1 ? { ...(state as State), points: 1000 } : null;
      }
      override resume(state: State, awaySeconds: number) {
        state.points += awaySeconds;
      }
    }
    const later = turnRules(soloServer(manifest, new Later()).game);
    expect(setup(later, data).state).toMatchObject({ tick: 9, state: { points: 1090 } });
    expect(setup(later, { ...data, version: 0 }).state).toMatchObject({ tick: 0 });
    expect(setup(rules, { ...data, state: { ...data.state, ticks: 100 } }).state.tick).toBe(0);
  });
});

describe('SoloRunner', () => {
  /** A server that answers at once, or fails while `down`. */
  function served() {
    const copy = fresh();
    const net = { down: false, batches: [] as Batch<unknown>[] };
    const resets: number[] = [];
    const runner: SoloRunner<State, { press: number }, unknown, string> = new SoloRunner(toy, {
      send: async (batch) => {
        if (net.down) throw new Error('unavailable');
        net.batches.push(batch);
        replay(toy, copy, batch as Batch<{ press: number }>);
      },
      onReset: () => resets.push(runner.tick),
    });
    runner.load(fresh());
    const play = async (frames: number) => {
      for (let i = 0; i < frames; i++) {
        runner.advance(1000 / 60);
        await Promise.resolve();
        await Promise.resolve();
      }
    };
    return { copy, net, runner, play, resets };
  }

  it('answers an input at the next tick and the server ends up with the same run', async () => {
    const { runner, copy, play } = served();
    await play(5);
    runner.act({ press: 1000 });
    await play(2);
    expect(runner.state?.points).toBeGreaterThanOrEqual(1000);
    await play(200);
    expect(runner.over).toBe(true);
    expect(runner.settled).toBe(true);
    expect(copy.state).toEqual(runner.state);
  });

  it('keeps what was played while the connection was down', async () => {
    const { runner, copy, net, play } = served();
    net.down = true;
    runner.act({ press: 50 });
    await play(60);
    expect(copy.tick).toBe(0);
    net.down = false;
    await play(200);
    expect(copy.state).toEqual(runner.state);
  });

  it('stands still while paused, but keeps in touch', async () => {
    const { runner, net, play } = served();
    await play(10);
    runner.paused = true;
    await play(20);
    const { tick } = runner;
    expect(runner.act({ press: 1 })).toBe(false);
    const sent = net.batches.length;
    await play(60 * 61);
    expect(runner.tick).toBe(tick);
    expect(net.batches.length).toBeGreaterThan(sent);
  });

  it('stands still while held, and plays what was pressed meanwhile once let go', async () => {
    const { runner, copy, play } = served();
    await play(10);
    const { tick } = runner;
    runner.held = true;
    expect(runner.act({ press: 1000 })).toBe(true);
    await play(60);
    expect(runner.tick).toBe(tick);
    expect(runner.state?.points).toBe(0);
    expect(copy.tick).toBe(tick);
    runner.held = false;
    await play(2);
    expect(runner.state?.points).toBeGreaterThanOrEqual(1000);
    expect(runner.tick).toBeLessThanOrEqual(tick + 3);
  });

  it('takes the server over its own copy, and plays on from there', async () => {
    const { runner, copy, play, resets } = served();
    runner.act({ press: 5 });
    await play(20);
    copy.state.points += 7;
    const theirs = structuredClone(copy);
    const before = runner.state?.points ?? 0;
    expect(runner.receive(theirs)).toBe(false);
    expect(resets).toHaveLength(1);
    expect(runner.state?.points).toBe(before + 7);
    expect(runner.tick).toBe(20);
  });

  it('goes on from a saved run it had just been playing', async () => {
    const { runner, copy, play } = served();
    await play(20);
    const saved = structuredClone(copy);
    saved.state.points += 50;
    runner.close();
    runner.clear();
    expect(runner.state).toBeNull();
    expect(runner.receive(saved)).toBe(true);
    expect(runner.state).toEqual(saved.state);
    await play(200);
    expect(runner.settled).toBe(true);
  });

  it('starts over for another run', () => {
    const { runner } = served();
    expect(runner.receive(fresh(9))).toBe(true);
    expect(runner.seed).toBe(9);
    expect(runner.tick).toBe(0);
  });
});
