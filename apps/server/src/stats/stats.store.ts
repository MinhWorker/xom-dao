import { and, count, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Db, DbTx } from '../db/db.module.js';
import { playerStats, statMatches } from '../db/schema.js';

/** An amount to add to one stat of one game (`core` `xp` is experience). */
export interface StatCount {
  gameId: string;
  name: string;
  amount: number;
  /** Keeps the highest amount ever counted instead of adding them up. */
  best?: boolean;
}

/** One stored count. */
export interface StatRow {
  gameId: string;
  name: string;
  value: number;
}

/** Where stats live: Postgres in real use, memory when there is no DATABASE_URL. */
export interface StatsStore {
  /** Adds one game's counts for an account; a game already counted changes nothing. */
  addMatch(userId: string, matchId: string, counts: StatCount[], tx?: DbTx): Promise<boolean>;
  /** Adds one count outside any game. */
  add(userId: string, count: StatCount): Promise<void>;
  counts(userId: string): Promise<StatRow[]>;
  /**
   * The highest counts of a stat of a game, most first (ties by account id); above 0 only. With
   * `among`, only those accounts'.
   */
  top(
    gameId: string,
    name: string,
    limit: number,
    among?: string[],
  ): Promise<{ userId: string; value: number }[]>;
  /** How many accounts (of `among`, when given) have more of a stat of a game than `value`. */
  above(gameId: string, name: string, value: number, among?: string[]): Promise<number>;
}

export class PgStatsStore implements StatsStore {
  constructor(private readonly db: Db) {}

  addMatch(userId: string, matchId: string, counts: StatCount[], tx?: DbTx) {
    return tx
      ? this.writeMatch(tx, userId, matchId, counts)
      : this.db.transaction((t) => this.writeMatch(t, userId, matchId, counts));
  }

  private async writeMatch(tx: DbTx, userId: string, matchId: string, counts: StatCount[]) {
    const [counted] = await tx
      .insert(statMatches)
      .values({ userId, matchId })
      .onConflictDoNothing()
      .returning({ matchId: statMatches.matchId });
    if (!counted) return false;
    for (const count of counts) await this.write(tx, userId, count);
    return true;
  }

  add(userId: string, count: StatCount) {
    return this.write(this.db, userId, count);
  }

  private async write(db: Db | DbTx, userId: string, { gameId, name, amount, best }: StatCount) {
    await db
      .insert(playerStats)
      .values({ userId, gameId, name, value: amount })
      .onConflictDoUpdate({
        target: [playerStats.userId, playerStats.gameId, playerStats.name],
        set: {
          value: best
            ? sql`greatest(${playerStats.value}, ${amount})`
            : sql`${playerStats.value} + ${amount}`,
        },
      });
  }

  counts(userId: string) {
    return this.db
      .select({ gameId: playerStats.gameId, name: playerStats.name, value: playerStats.value })
      .from(playerStats)
      .where(eq(playerStats.userId, userId));
  }

  top(gameId: string, name: string, limit: number, among?: string[]) {
    return this.db
      .select({ userId: playerStats.userId, value: playerStats.value })
      .from(playerStats)
      .where(
        and(
          eq(playerStats.gameId, gameId),
          eq(playerStats.name, name),
          gt(playerStats.value, 0),
          among && inArray(playerStats.userId, among),
        ),
      )
      .orderBy(desc(playerStats.value), playerStats.userId)
      .limit(limit);
  }

  async above(gameId: string, name: string, value: number, among?: string[]) {
    const [row] = await this.db
      .select({ n: count() })
      .from(playerStats)
      .where(
        and(
          eq(playerStats.gameId, gameId),
          eq(playerStats.name, name),
          gt(playerStats.value, value),
          among && inArray(playerStats.userId, among),
        ),
      );
    return Number(row?.n ?? 0);
  }
}

/** Used by tests and when the server runs without a database (stats vanish on restart). */
export class MemoryStatsStore implements StatsStore {
  /** Values by `user game name`. */
  private readonly values = new Map<string, { userId: string } & StatRow>();
  private readonly matches = new Set<string>();

  async addMatch(userId: string, matchId: string, counts: StatCount[]) {
    if (this.matches.has(`${userId} ${matchId}`)) return false;
    this.matches.add(`${userId} ${matchId}`);
    for (const count of counts) await this.add(userId, count);
    return true;
  }

  async counts(userId: string) {
    return [...this.values.values()]
      .filter((row) => row.userId === userId)
      .map(({ gameId, name, value }) => ({ gameId, name, value }));
  }

  async top(gameId: string, name: string, limit: number, among?: string[]) {
    return this.board(gameId, name, among)
      .sort((a, b) => b.value - a.value || (a.userId < b.userId ? -1 : 1))
      .slice(0, limit)
      .map(({ userId, value }) => ({ userId, value }));
  }

  async above(gameId: string, name: string, value: number, among?: string[]) {
    return this.board(gameId, name, among).filter((row) => row.value > value).length;
  }

  private board(gameId: string, name: string, among?: string[]) {
    return [...this.values.values()].filter(
      (row) =>
        row.gameId === gameId &&
        row.name === name &&
        row.value > 0 &&
        (!among || among.includes(row.userId)),
    );
  }

  async add(userId: string, { gameId, name, amount, best }: StatCount) {
    const key = `${userId} ${gameId} ${name}`;
    const row = this.values.get(key) ?? { userId, gameId, name, value: 0 };
    this.values.set(key, {
      ...row,
      value: best ? Math.max(row.value, amount) : row.value + amount,
    });
  }
}
