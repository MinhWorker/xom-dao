import { optionsSchema, testRealtimeGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { ElementGame } from './ElementGame.js';
import { type BotLevel, COUNTDOWN_TICKS, MATCH_TICKS, PICK_TICKS } from './model.js';

/** A Match of computers only, run for as long as it can last. */
function botMatch(level: BotLevel, seats: number, seed: number, mode: 'solo' | 'teams' = 'solo') {
  const ids = ['a', 'b', 'c', 'd'].slice(0, seats);
  const options = optionsSchema(manifest).parse({ level, mode });
  const game = testRealtimeGame(new ElementGame(), ids, { options, seed, bots: ids });
  let skills = 0;
  let items = 0;
  let firstOut = Number.POSITIVE_INFINITY;
  for (let t = 0; t < PICK_TICKS + COUNTDOWN_TICKS + MATCH_TICKS && !game.result; t++) {
    const before = game.state;
    game.tick();
    const after = game.state;
    after.players.forEach((p, i) => {
      if (p.skillCd > (before.players[i]?.skillCd ?? 0)) skills++;
      if (p.out !== null) firstOut = Math.min(firstOut, t);
    });
    if (after.items.length < before.items.length) items++;
  }
  return { game, skills, items, firstOut };
}

describe('the computer player', () => {
  for (const level of ['easy', 'normal', 'hard'] as const) {
    it(`plays a Match of four to its end at ${level}`, () => {
      for (const seed of [1, 2, 3]) {
        const { game, firstOut } = botMatch(level, 4, seed);
        const places = game.result?.seats.map((s) => s.place) ?? [];
        expect(places, `seed ${seed}`).toHaveLength(4);
        expect(Math.min(...places)).toBe(1);
        // Nobody blows themselves up straight away.
        expect(firstOut).toBeGreaterThan(COUNTDOWN_TICKS + 200);
      }
    });
  }

  it('uses skills and picks things up from Vừa up', () => {
    const { skills, items } = botMatch('hard', 4, 5);
    expect(skills).toBeGreaterThan(3);
    expect(items).toBeGreaterThan(0);
  });

  it('plays teams to a result', () => {
    const { game } = botMatch('normal', 4, 2, 'teams');
    const places = game.result?.seats.map((s) => s.place) ?? [];
    expect(places[0]).toBe(places[2]);
    expect(places[1]).toBe(places[3]);
  });
});
