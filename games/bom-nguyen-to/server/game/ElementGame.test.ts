import { optionsSchema, realtimeRules, testRealtimeGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { ElementGame } from './ElementGame.js';
import {
  COUNTDOWN_TICKS,
  ELEMENTS,
  FUSE_TICKS,
  type Input,
  MATCH_TICKS,
  PICK_TICKS,
  SHRINK_AT,
} from './model.js';

const solo = optionsSchema(manifest).parse({});
const teams = optionsSchema(manifest).parse({ mode: 'teams' });
const match = (players = ['a', 'b'], options = solo, bots: string[] = []) =>
  testRealtimeGame(new ElementGame(), players, { options, seed: 3, bots });
const hold = (move: Input['move'], more: Partial<Input> = {}): Input => ({ move, ...more });

/** A Match past the pick and the countdown, everyone ready on the first tick. */
function fighting(players = ['a', 'b'], options = solo) {
  const game = match(players, options);
  players.forEach((p, i) => {
    game.input(p, i, hold('none', { ready: true }));
  });
  game.tick(1 + COUNTDOWN_TICKS);
  return game;
}

describe('Bom Nguyên Tố', () => {
  it('declares a Realtime game for 1 to 4 players', () => {
    expect(realtimeRules(new ElementGame())).toMatchObject({ tickRate: 20, snapshotRate: 10 });
    expect(manifest).toMatchObject({ minPlayers: 1, maxPlayers: 4, status: 'ready' });
  });

  it('opens with a pick that ends once everyone is ready', () => {
    const game = match();
    game.input('a', 0, hold('none', { pick: 'ice' })).tick(5);
    expect(game.state).toMatchObject({ phase: 'pick' });
    expect(game.state.players[0]?.element).toBe('ice');
    game.input('a', 1, hold('none', { ready: true })).input('b', 0, hold('none', { ready: true }));
    game.tick();
    expect(game.state).toMatchObject({ phase: 'fight', startAt: 6 });
    game.input('a', 2, hold('none', { pick: 'fire' })).tick();
    expect(game.state.players[0]?.element).toBe('ice');
  });

  it('starts the fight anyway when the pick runs out', () => {
    const game = match().tick(PICK_TICKS);
    expect(game.state).toMatchObject({ phase: 'fight', startAt: PICK_TICKS });
  });

  it('lets nobody move during the countdown, then walks', () => {
    const game = match();
    game.input('a', 0, hold('none', { ready: true })).input('b', 0, hold('none', { ready: true }));
    game
      .tick(2)
      .input('a', 1, hold('right'))
      .tick(COUNTDOWN_TICKS - 1);
    expect(game.state.players[0]).toMatchObject({ x: 0.5, move: 'none' });
    game.input('a', 2, hold('right')).tick(10);
    expect(game.state.players[0]?.x).toBeCloseTo(0.5 + 1.6);
  });

  it('dashes faster for a moment', () => {
    const game = fighting();
    game.input('a', 1, hold('right', { dash: true })).tick(10);
    expect(game.state.players[0]?.x).toBeGreaterThan(0.5 + 2.5);
    expect(game.state.players[0]?.dashCd).toBeGreaterThan(0);
  });

  it('gives a fire boost to the next bomb', () => {
    const game = fighting();
    const me = game.state.players[0];
    if (me) me.element = 'fire';
    game.input('a', 1, hold('none', { skill: true, bomb: true })).tick();
    expect(game.state.bombs[0]).toMatchObject({ kind: 'fire', range: 3 });
    expect(game.state.players[0]?.skillCd).toBeGreaterThan(0);
  });

  it('hurts the bomber with their own bomb, but not a teammate', () => {
    const game = fighting(['a', 'b', 'c', 'd'], teams);
    game.input('a', 1, hold('none', { bomb: true })).tick(FUSE_TICKS + 1);
    expect(game.state.players[0]?.hp).toBe(65);
  });

  it('ends in a team win when the other side is out', () => {
    const game = fighting(['a', 'b', 'c', 'd'], teams);
    for (const seat of [1, 3]) {
      const p = game.state.players[seat];
      if (p) p.hp = 1;
    }
    for (const seat of [1, 3]) {
      const p = game.state.players[seat];
      if (p) p.out = 0;
    }
    game.tick();
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 3, 1, 3]);
  });

  it('plays alone as practice until knocked out', () => {
    const game = fighting(['a']);
    game.tick(SHRINK_AT - 1);
    expect(game.result).toBeNull();
    game.tick(10);
    expect(game.result?.seats).toMatchObject([{ place: 1, score: 0 }]);
  });

  it('ends at the time limit, the side with more HP first', () => {
    const game = fighting();
    for (const p of game.state.players) p.x = p.y = 4.5;
    const b = game.state.players[1];
    if (b) b.hp = 40;
    game.tick(MATCH_TICKS + 1);
    expect(game.result?.seats.map((s) => s.place)).toEqual([1, 2]);
  });

  it('drops the outer ring after two minutes and knocks out whoever is in it', () => {
    const game = fighting();
    game.tick(SHRINK_AT);
    expect(game.state.rings).toBe(1);
    expect(game.state.rows[0]).toBe('xxxxxxxxxxx');
    expect(game.result?.seats.every((s) => s.place === 1)).toBe(true);
  });

  it('plays a whole Match between computers to a result', () => {
    for (const level of ['easy', 'hard'] as const) {
      for (const mode of ['solo', 'teams'] as const) {
        const options = optionsSchema(manifest).parse({ level, mode });
        const ids = ['a', 'b', 'c', 'd'];
        const game = match(ids, options, ids);
        game.tick(PICK_TICKS + COUNTDOWN_TICKS + MATCH_TICKS + 5);
        expect(game.result).not.toBeNull();
        expect(game.state.players.every((p) => ELEMENTS.includes(p.element))).toBe(true);
      }
    }
  }, 30_000);
});
