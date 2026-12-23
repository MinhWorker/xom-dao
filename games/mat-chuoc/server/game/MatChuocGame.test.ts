import { optionsSchema, testGame } from '@xomdao/sdk';
import { describe, expect, it } from 'vitest';
import manifest from '../../manifest.js';
import { claimsOf, MatChuocGame } from './MatChuocGame.js';
import type { Claims, State, View } from './model.js';
import { EAST, kindOf, type Tile } from './tiles.js';

const IDS = ['a', 'b', 'c', 'd'];
const MIN = [0, 1, 3];
function match(options: object = {}, seed = 1, bots = IDS) {
  return testGame(new MatChuocGame(), IDS, {
    options: optionsSchema(manifest).parse(options),
    seed,
    bots,
  });
}
type Match = ReturnType<typeof match>;

/** Every tile is somewhere, once. */
function whole(state: State) {
  const all = [
    ...state.wall,
    ...state.racks.flat(),
    ...state.flowers.flat(),
    ...state.discards.flat(),
    ...state.melds.flat().flatMap((m) => m.tiles),
  ];
  return all.length === 144 && new Set(all).size === 144;
}

/** Computers play everyone until `until`; true if it came to that. */
function play(game: Match, until: (s: State) => boolean, check?: (s: State) => void) {
  for (let i = 0; i < 20_000; i++) {
    const state = game.state as State;
    check?.(state);
    if (until(state)) return true;
    if (game.result) return false;
    let moved = false;
    for (const id of IDS) {
      const move = game.bot(id);
      if (!move) continue;
      game.send(id, move.event, move.payload as object);
      moved = true;
      break;
    }
    if (!moved) game.fireTimer();
  }
  throw new Error('The Match never ended');
}

describe('mat-chuoc', () => {
  it('deals 13 tiles, one more to the dealer, flowers set aside, all hidden', () => {
    const game = match();
    const { racks, dealer } = game.state as State;
    expect(racks.map((r) => r.length)).toEqual([0, 1, 2, 3].map((s) => (s === dealer ? 14 : 13)));
    expect(racks.flat().every((t) => t < 136)).toBe(true);
    expect(whole(game.state as State)).toBe(true);
    for (const id of [...IDS, null])
      game.assertHidden(id, (game.state as State).wall, ...racks.filter((_, s) => IDS[s] !== id));
    expect(game.error('a', 'discard', { tile: racks[0]?.[0] })).toBe('Chưa tới lượt bạn');
  });

  it('computers play whole Matches; no tile is ever lost and the points add up', () => {
    let wins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const game = match({ hands: 4, minFan: MIN[seed % 3] }, seed);
      play(
        game,
        () => false,
        (s) => {
          if (!whole(s)) throw new Error('A tile is missing');
        },
      );
      const { points, results } = game.state as State;
      expect(results).toHaveLength(4);
      expect(points.reduce((a, b) => a + b, 0)).toBe(0);
      wins += results.filter((r) => r.winner >= 0).length;
      for (const r of results)
        if (r.winner >= 0) expect(r.total).toBeGreaterThanOrEqual(MIN[seed % 3] as number);
      expect(game.result?.seats.map((s) => s.score)).toEqual(points);
    }
    expect(wins).toBeGreaterThan(30);
  }, 30_000);

  it('a phỗng beats an ăn, and the taker discards without drawing', () => {
    for (let seed = 1; seed < 60; seed++) {
      const game = match({}, seed);
      const both = (s: State) => {
        const types = (s.claims?.options ?? []).map((o) => o.map((c) => c.type));
        const pong = types.findIndex((t) => t.includes('pong') && !t.includes('chow'));
        return pong >= 0 && types.some((t, i) => i !== pong && t.includes('chow'));
      };
      if (!play(game, both)) continue;
      const claims = (game.state as State).claims as Claims;
      const chower = claims.options.findIndex((o) => o.some((c) => c.type === 'chow'));
      const ponger = claims.options.findIndex(
        (o) => o.some((c) => c.type === 'pong') && !o.some((c) => c.type === 'chow'),
      );
      const chow = claims.options[chower]?.find((c) => c.type === 'chow');
      expect((game.view(IDS[ponger] as string) as View).claims).toBeTruthy();
      game.send(IDS[chower] as string, 'claim', chow as object);
      expect(game.state.phase).toBe('claim');
      expect(game.error(IDS[chower] as string, 'pass')).toBe('Bạn đã chọn rồi');
      game.send(IDS[ponger] as string, 'claim', { type: 'pong' });
      const s = game.state as State;
      expect(s.turn).toBe(ponger);
      expect(s.drawn).toBeNull();
      expect(s.melds[ponger]?.at(-1)?.taken).toBe(claims.tile);
      expect(s.discards[claims.from]).not.toContain(claims.tile);
      expect((game.view(IDS[ponger] as string) as View).canWin).toBe(false);
      return;
    }
    throw new Error('No such claim came up');
  });

  it('only the next seat may ăn, and only suited tiles', () => {
    const { state } = match();
    const s = { ...(state as State), racks: [[4, 8], [4, 8], [], [4, 8, 108, 112]] as Tile[][] };
    s.wall = [1];
    expect(claimsOf(s, 1, 0, 0, false).map((c) => c.type)).toEqual(['chow']);
    expect(claimsOf(s, 3, 0, 0, false)).toEqual([]);
    expect(kindOf(116)).toBe(EAST + 2);
    expect(claimsOf(s, 3, 116, 2, false)).toEqual([]);
  });

  it('time running out throws the tile just drawn, and passes on a discard', () => {
    const game = match({}, 3, []);
    game.fireTimer();
    const { drawn, dealer } = game.state as State;
    game.fireTimer();
    expect((game.state as State).discards[dealer]).toEqual([drawn]);
    while ((game.state as State).phase === 'claim') game.fireTimer();
    expect((game.state as State).turn).toBe((dealer + 1) % 4);
  });

  it('the next hand starts once every person wants it', () => {
    const game = match({ hands: 4 }, 2, ['c', 'd']);
    play(game, (s) => s.phase === 'show');
    game.send('a', 'next');
    expect(game.state.phase).toBe('show');
    game.send('b', 'next');
    expect(game.state.phase).toBe('deal');
    expect((game.state as State).hand).toBe(2);
  });
});
