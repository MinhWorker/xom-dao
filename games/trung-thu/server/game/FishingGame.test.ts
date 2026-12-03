import { optionsSchema, realtimeRules, testRealtimeGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { FishingGame } from './FishingGame.js';
import {
  COUNTDOWN_TICKS,
  FLY_TICKS,
  jettyOf,
  KINDS,
  onWater,
  REACH,
  REEL_TICKS,
  type State,
} from './model.js';
import { landing } from './pond.js';

const options = optionsSchema(manifest).parse({ seconds: 90 });
const match = (players = ['a', 'b'], seed = 1, bots: string[] = []) =>
  testRealtimeGame(new FishingGame(), players, { options, seed, bots });
const started = (players?: string[], seed?: number) => match(players, seed).tick(COUNTDOWN_TICKS);

/** Puts a fish right at seat 0's float and lets it bite. */
function bite(game: ReturnType<typeof started>, seq = 0) {
  const line = () => game.state.lines[0] as State['lines'][number];
  game.input('a', seq, { act: 'cast', x: 0, z: 0 }).tick(FLY_TICKS + 1);
  expect(line().phase).toBe('wait');
  for (let i = 0; i < 2000 && line().phase !== 'bite'; i++) game.tick();
  expect(line().phase).toBe('bite');
  return line;
}

describe('Câu Cá Trung Thu', () => {
  it('declares a Realtime game the host can run', () => {
    expect(realtimeRules(new FishingGame())).toMatchObject({ tickRate: 20, snapshotEvery: 2 });
    expect(manifest).toMatchObject({ bots: true, minPlayers: 1, maxPlayers: 4 });
  });

  it('refuses casts during the countdown', () => {
    const game = match();
    game.input('a', 0, { act: 'cast', x: 0, z: 0 }).tick(COUNTDOWN_TICKS - 1);
    expect(game.state.lines[0]?.phase).toBe('idle');
  });

  it('lands a cast within reach and on the water', () => {
    for (const [x, z] of [
      [0, 0],
      [-30, 0],
      [20, -20],
      [0, 10],
    ] as const) {
      const at = landing(0, 2, x, z);
      const jetty = jettyOf(0, 2);
      expect(onWater(at.x, at.z, 0.2)).toBe(true);
      expect(Math.hypot(at.x - jetty.x, at.z - jetty.z)).toBeLessThanOrEqual(REACH + 1e-9);
    }
  });

  it('catches what bites when the player strikes in time', () => {
    const game = started(['a'], 3);
    const line = bite(game);
    const fish = game.state.fish.find((f) => f.id === line().fish);
    const kind = fish?.kind ?? 'sandal';
    game.input('a', 1, { act: 'pull' }).tick(REEL_TICKS + 1);
    expect(line()).toMatchObject({ phase: 'idle', catch: kind, points: KINDS[kind].points });
    expect(line().bag[kind]).toBe(1);
    expect(game.state.fish.some((f) => f.id === fish?.id)).toBe(false);
  });

  it('lets the fish get away when the player is too slow', () => {
    const game = started(['a'], 3);
    const line = bite(game);
    const id = line().fish;
    game.tick(40);
    expect(line()).toMatchObject({ phase: 'wait', points: 0 });
    expect(line().missAt).toBeGreaterThan(0);
    expect(game.state.fish.find((f) => f.id === id)?.mode ?? 'flee').toBe('flee');
  });

  it('brings an empty line in when the player pulls before a bite', () => {
    const game = started(['a']);
    game.input('a', 0, { act: 'cast', x: 0, z: 0 }).tick(2);
    game.input('a', 1, { act: 'pull' }).tick(REEL_TICKS + 1);
    expect(game.state.lines[0]).toMatchObject({ phase: 'idle', points: 0, catch: null });
  });

  it('ends when the time is up, places by points', () => {
    const game = started(['a', 'b'], 5);
    bite(game);
    game.input('a', 1, { act: 'pull' });
    game.tick(90 * 20 + 60);
    const result = game.result;
    expect(result).not.toBeNull();
    const a = game.state.lines[0]?.points ?? 0;
    expect(result?.seats.map((s) => s.place)).toEqual(a > 0 ? [1, 2] : [1, 1]);
  });

  it('lets the computer fish on its own', () => {
    const totals: number[] = [];
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const game = testRealtimeGame(new FishingGame(), ['x', 'y', 'z'], {
        options: optionsSchema(manifest).parse({ seconds: 90, level }),
        seed: 11,
        bots: ['x', 'y', 'z'],
      });
      game.tick(COUNTDOWN_TICKS + 90 * 20 + 60);
      expect(game.result).not.toBeNull();
      totals.push(game.state.lines.reduce((s, l) => s + l.points, 0));
    }
    for (const t of totals) expect(t).toBeGreaterThan(10);
  });
});
