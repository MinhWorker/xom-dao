import { RANKING_LIMIT, XP_PER_GAME } from '@xomdao/shared';
import { describe, expect, it } from 'vitest';
import { AccountsService } from '../accounts/accounts.service.js';
import { MemoryAccountsStore } from '../accounts/accounts.store.js';
import type { FinishedGame } from '../matches/finished-game.js';
import { StatsService } from './stats.service.js';
import { MemoryStatsStore } from './stats.store.js';

async function setup(names: string[]) {
  const accounts = new AccountsService(new MemoryAccountsStore());
  const stats = new StatsService(new MemoryStatsStore(), accounts);
  const ids: string[] = [];
  for (const name of names) ids.push((await accounts.guest(name)).user.id);
  return { stats, ids };
}

let matches = 0;
/** A finished game of `gameId` between `players` (and a bot), won by `winner`. */
const game = (
  gameId: string,
  players: string[],
  winner: string | null,
  stats: FinishedGame['result']['stats'] = [],
): FinishedGame => ({
  gameId,
  matchId: `m${++matches}`,
  startedAt: 0,
  endedAt: 0,
  seats: [
    ...players.map((id) => ({ id, name: id, bot: false, left: false })),
    { id: 'bot', name: 'Máy', bot: true, left: false },
  ],
  result: {
    seats: [...players, 'bot'].map((player) => ({
      player,
      place: winner === null || player === winner ? 1 : 2,
    })),
    stats,
  },
});

describe('Thống kê, xếp hạng', () => {
  it('counts each game once, for people only, with experience', async () => {
    const { stats, ids } = await setup(['Lan']);
    const [lan] = ids as [string];
    const once = game('caro', [lan], lan);
    await stats.recordMatch(once);
    await stats.recordMatch(once);
    await stats.recordMatch(game('caro', [lan], 'bot'));
    const mine = await stats.playerStats(lan);
    expect(mine).toMatchObject({ played: 2, won: 1, level: 1 });
    expect(mine.xp).toBe(2 * XP_PER_GAME);
    await expect(stats.playerStats('bot')).rejects.toThrow('Không tìm thấy');
  });

  it('ranks everyone by experience and each game by wins, after many games', async () => {
    const { stats, ids } = await setup(['An', 'Bình', 'Chi', 'Dũng']);
    const [an, binh, chi, dung] = ids as [string, string, string, string];
    // Caro: Bình wins 3, An and Chi 2, Dũng none.
    const caro: [string, string, string | null][] = [
      [an, binh, binh],
      [binh, chi, binh],
      [an, chi, an],
      [binh, dung, binh],
      [an, dung, an],
      [chi, dung, chi],
      [chi, an, chi],
      [dung, an, null],
    ];
    for (const [a, b, winner] of caro) await stats.recordMatch(game('caro', [a, b], winner));
    // Dũng plays Tiến Lên a lot without winning: the most experience.
    for (let i = 0; i < 6; i++) await stats.recordMatch(game('tien-len', [dung], null));

    const board = await stats.ranking('caro', dung);
    expect(board.entries[0]).toMatchObject({ id: binh, value: 3, rank: 1 });
    // A tie shares its rank, in account id order.
    expect(board.entries.slice(1).map((e) => [e.id, e.value, e.rank])).toEqual(
      [an, chi].sort().map((id) => [id, 2, 2]),
    );
    // Not on the board: no wins.
    expect(board.me).toBeNull();

    const everyone = await stats.ranking('core', chi);
    expect(everyone.entries.map((e) => [e.id, e.value])).toEqual([
      [dung, 10 * XP_PER_GAME],
      [an, 5 * XP_PER_GAME],
      [chi, 4 * XP_PER_GAME],
      [binh, 3 * XP_PER_GAME],
    ]);
    expect(everyone.me).toMatchObject({ id: chi, rank: 3 });

    const mine = await stats.playerStats(an);
    expect(mine.ranks).toEqual([
      { board: 'core', value: 5 * XP_PER_GAME, rank: 2 },
      { board: 'caro', value: 2, rank: 2 },
    ]);
    await expect(stats.ranking('dua-xe', an)).rejects.toThrow('Không có bảng');
  });

  it('ranks a player among their friends only', async () => {
    const { stats, ids } = await setup(['An', 'Bình', 'Chi', 'Dũng']);
    const [an, binh, chi, dung] = ids as [string, string, string, string];
    const wins: [string, number][] = [
      [binh, 4],
      [chi, 3],
      [an, 2],
    ];
    for (const [player, times] of wins) {
      for (let i = 0; i < times; i++) await stats.recordMatch(game('caro', [player], player));
    }

    expect((await stats.ranking('caro', an)).me).toMatchObject({ rank: 3 });
    const friends = await stats.ranking('caro', an, [chi, dung]);
    expect(friends.entries.map((e) => [e.id, e.value, e.rank])).toEqual([
      [chi, 3, 1],
      [an, 2, 2],
    ]);
    expect(friends.me).toMatchObject({ id: an, rank: 2 });
    expect((await stats.ranking('caro', an, [])).entries.map((e) => e.id)).toEqual([an]);
    expect(await stats.ranking('caro', dung, [])).toMatchObject({ entries: [], me: null });
  });

  it("gives a player's rank among friends below the top of the board", async () => {
    const names = Array.from({ length: RANKING_LIMIT + 2 }, (_, i) => `Bạn ${i}`);
    const { stats, ids } = await setup(names);
    const [me, stranger, ...friends] = ids as [string, string, ...string[]];
    for (const id of [stranger, ...friends]) {
      for (let i = 0; i < 2; i++) await stats.recordMatch(game('caro', [id], id));
    }
    await stats.recordMatch(game('caro', [me], me));
    const board = await stats.ranking('caro', me, friends);
    expect(board.entries).toHaveLength(RANKING_LIMIT);
    expect(board.me).toMatchObject({ id: me, value: 1, rank: RANKING_LIMIT + 1 });
  });

  it('keeps the best score of a solo Game and ranks by it', async () => {
    const { stats, ids } = await setup(['An', 'Bình', 'Chi']);
    const [an, binh, chi] = ids as [string, string, string];
    const run = (player: string, score: number): FinishedGame => ({
      gameId: 'ban-trung',
      matchId: `m${++matches}`,
      startedAt: 0,
      endedAt: 0,
      seats: [{ id: player, name: player, bot: false, left: false }],
      result: { seats: [{ player, place: 1, score }] },
    });
    for (const [player, score] of [
      [an, 900],
      [an, 400],
      [binh, 1200],
      [chi, 0],
    ] as const)
      await stats.recordMatch(run(player, score));

    const board = await stats.ranking('ban-trung', an);
    expect(board.entries.map((e) => [e.id, e.value, e.rank])).toEqual([
      [binh, 1200, 1],
      [an, 900, 2],
    ]);
    expect(board.me).toMatchObject({ value: 900, rank: 2 });
    expect((await stats.ranking('ban-trung', chi)).me).toBeNull();

    await stats.recordMatch(game('caro', [an], an));
    const mine = await stats.playerStats(an);
    expect(mine).toMatchObject({ played: 3, won: 1, solo: 2 });
    expect(mine.ranks.map((r) => r.board)).toEqual(['core', 'caro', 'ban-trung']);
  });
});
