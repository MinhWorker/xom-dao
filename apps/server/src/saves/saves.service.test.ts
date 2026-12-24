import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountsService } from '../accounts/accounts.service.js';
import { MemoryAccountsStore, PgAccountsStore } from '../accounts/accounts.store.js';
import type { Db } from '../db/db.module.js';
import { StatsService } from '../stats/stats.service.js';
import { MemoryStatsStore, PgStatsStore } from '../stats/stats.store.js';
import { freshDb, TEST_DATABASE_URL } from '../testing/pg.js';
import { SavesService } from './saves.service.js';
import { MemorySavesStore, PgSavesStore } from './saves.store.js';

function suite(connect: () => Promise<{ db: Db | null; drop?: () => Promise<void> }>) {
  let saves: SavesService;
  let stats: StatsService;
  let accounts: AccountsService;
  let drop: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    const opened = await connect();
    drop = opened.drop;
    const { db } = opened;
    accounts = new AccountsService(db ? new PgAccountsStore(db) : new MemoryAccountsStore());
    stats = new StatsService(db ? new PgStatsStore(db) : new MemoryStatsStore(), accounts);
    saves = new SavesService(db ? new PgSavesStore(db) : new MemorySavesStore(), stats);
  });
  afterAll(() => drop?.());
  const player = async () => (await accounts.guest('Lan')).user.id;

  it('gives back the last run kept, exactly as it was', async () => {
    const lan = await player();
    expect(await saves.open(lan, 'ban-trung')).toBeNull();
    const data = { z: 0.1 + 0.2, a: [1e-9, -3, 1 / 3], text: 'gà', deep: { b: null, a: true } };
    saves.keep(lan, 'ban-trung', { data: { old: 1 }, score: 5 });
    saves.keep(lan, 'ban-trung', { data, score: 40.7 });
    const open = await saves.open(lan, 'ban-trung');
    expect(JSON.stringify(open?.data)).toBe(JSON.stringify(data));
    expect(open?.awayMs).toBeLessThan(5000);
    expect(await saves.info(lan, 'ban-trung')).toMatchObject({ score: 40 });
    expect(await saves.info(lan, 'caro')).toBeNull();
  });

  it('counts a kept score for the best, which dropping the run leaves', async () => {
    const lan = await player();
    saves.keep(lan, 'ban-trung', { data: {}, score: 900 });
    saves.keep(lan, 'ban-trung', { data: {}, score: 300 });
    saves.drop(lan, 'ban-trung');
    expect(await saves.info(lan, 'ban-trung')).toBeNull();
    expect((await stats.ranking('ban-trung', lan)).me).toMatchObject({ value: 900 });
    expect(await stats.playerStats(lan)).toMatchObject({ played: 0 });
  });

  it("keeps a run of a day's challenge apart, for that day only", async () => {
    const lan = await player();
    const day = '2026-12-25';
    saves.keep(lan, 'ban-trung', { data: { n: 1 }, score: 10 });
    saves.keep(lan, 'ban-trung', { data: { n: 2 }, score: 700 }, day);
    expect(await saves.open(lan, 'ban-trung', day)).toMatchObject({ data: { n: 2 } });
    expect(await saves.open(lan, 'ban-trung', '2026-12-26')).toBeNull();
    expect((await stats.ranking('ban-trung', lan)).me).toMatchObject({ value: 10 });
    expect((await stats.dailyRanking('ban-trung', day, lan)).me).toMatchObject({ value: 700 });
    saves.drop(lan, 'ban-trung', day);
    expect(await saves.info(lan, 'ban-trung', day)).toBeNull();
    expect(await saves.info(lan, 'ban-trung')).toMatchObject({ score: 10 });
    expect(await stats.dailyScore(lan, 'ban-trung', day)).toBe(700);
    expect(await stats.dailyScore(lan, 'ban-trung', '2026-12-26')).toBeNull();
  });

  it('waits for what is still being written', async () => {
    const lan = await player();
    saves.keep(lan, 'ban-trung', { data: { n: 1 }, score: 1 });
    await saves.flush();
    expect(await saves.info(lan, 'ban-trung')).toMatchObject({ score: 1 });
  });
}

describe('saves in memory', () => suite(async () => ({ db: null })));
describe.skipIf(!TEST_DATABASE_URL)('saves in Postgres', () => suite(freshDb));
