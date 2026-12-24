import { Inject, Injectable } from '@nestjs/common';
import { isSolo } from '@xomdao/sdk';
import {
  CORE_BOARD,
  getGame,
  levelOf,
  type PlayerStats,
  RANKING_LIMIT,
  type RankInfo,
  type Ranking,
  type RankingEntry,
  serverGames,
  XP_PER_GAME,
} from '@xomdao/shared';
import { AccountsService } from '../accounts/accounts.service.js';
import type { DbTx } from '../db/db.module.js';
import { type FinishedGame, seatOf, won } from '../matches/finished-game.js';
import type { StatCount, StatRow, StatsStore } from './stats.store.js';

export const STATS_STORE = Symbol('STATS_STORE');

export class StatsError extends Error {}

/** Whether a game is a solo Game: its board ranks best scores. */
const soloGame = (gameId: string) =>
  serverGames.some(({ manifest }) => manifest.id === gameId && isSolo(manifest));

/** A score as the boards keep it: a whole number the database's `integer` holds. */
const wholeScore = (score = 0) => Math.min(2_147_483_647, Math.floor(score));

/** The stat that keeps a day's challenge scores, one of a kind each day (a Game's own never has a `:`). */
const dailyStat = (day: string) => `daily:${day}`;

/** A board's stat: experience on `core`, wins on a game's, the best score on a solo Game's. */
const boardStat = (board: string) =>
  board === CORE_BOARD
    ? { gameId: CORE_BOARD, name: 'xp' }
    : { gameId: board, name: soloGame(board) ? 'best' : 'won' };

/**
 * Thống kê, xếp hạng. It owns `player_stats` and `stat_matches`.
 *
 * Every settled Match (`recordMatch`, from `ResultsService.settle`) counts, once per Match and for
 * people only: `played`, `won` for first place (not a draw), the game's own `ctx.stat` counts, and
 * `XP_PER_GAME` experience.
 *
 * `best` keeps the highest score of a solo Game; a run of a day's challenge counts in that day's stat
 * instead (`dailyStat`).
 *
 * Rankings read the counts: `core` by experience, a game's board by its wins, a solo Game's by
 * best scores.
 */
@Injectable()
export class StatsService {
  constructor(
    @Inject(STATS_STORE) private readonly store: StatsStore,
    private readonly accounts: AccountsService,
  ) {}

  /** Counts a settled Match for the people at the table. */
  async recordMatch(game: FinishedGame, tx?: DbTx): Promise<void> {
    const { gameId, matchId, seats, result } = game;
    for (const seat of seats) {
      if (seat.bot) continue;
      const counts: StatCount[] = [
        { gameId, name: 'played', amount: 1 },
        { gameId: CORE_BOARD, name: 'xp', amount: XP_PER_GAME },
      ];
      const score = wholeScore(seatOf(game, seat.id)?.score);
      if (game.day) {
        counts.push({ gameId, name: dailyStat(game.day), amount: score, best: true });
      } else if (soloGame(gameId) && score > 0) {
        counts.push({ gameId, name: 'best', amount: score, best: true });
      }
      if (won(game, seat.id)) counts.push({ gameId, name: 'won', amount: 1 });
      for (const stat of result.stats ?? []) {
        if (stat.player === seat.id) counts.push({ gameId, name: stat.name, amount: stat.amount });
      }
      await this.store.addMatch(seat.id, matchId, counts, tx);
    }
  }

  /**
   * A solo run still going on is kept: its score counts for the player's best already, or for the
   * challenge of `day`.
   */
  async recordBest(userId: string, gameId: string, score: number, day?: string) {
    const name = day ? dailyStat(day) : 'best';
    if (day || (soloGame(gameId) && score > 0)) {
      await this.store.add(userId, { gameId, name, amount: wholeScore(score), best: true });
    }
  }

  /** The player's score in the challenge of `day`; `null` before they play it. */
  async dailyScore(userId: string, gameId: string, day: string): Promise<number | null> {
    const rows = await this.store.counts(userId);
    return rows.find((r) => r.gameId === gameId && r.name === dailyStat(day))?.value ?? null;
  }

  /** The board of the challenge of `day`, and `me`'s row when they are on it. */
  dailyRanking(gameId: string, day: string, me: string): Promise<Ranking> {
    return this.rankingOf(gameId, { gameId, name: dailyStat(day) }, me);
  }

  /** Someone's level, totals and ranks. */
  async playerStats(userId: string): Promise<PlayerStats> {
    if (!(await this.accounts.userById(userId))) throw new StatsError('Không tìm thấy người chơi');
    const rows = await this.store.counts(userId);
    const xp = countOf(rows, CORE_BOARD, 'xp');
    const ranks: RankInfo[] = [];
    for (const board of [CORE_BOARD, ...boardsOf(rows)]) {
      const { gameId, name } = boardStat(board);
      const value = countOf(rows, gameId, name);
      if (value > 0) {
        ranks.push({ board, value, rank: (await this.store.above(gameId, name, value)) + 1 });
      }
    }
    // Everyone's board first, then games by wins, then solo Games by best score.
    const group = ({ board }: RankInfo) => (board === CORE_BOARD ? 0 : soloGame(board) ? 2 : 1);
    ranks.sort((a, b) => group(a) - group(b) || b.value - a.value);
    return {
      userId,
      xp,
      ...levelOf(xp),
      played: total(rows, 'played'),
      won: total(rows, 'won'),
      solo: total(
        rows.filter((r) => soloGame(r.gameId)),
        'played',
      ),
      ranks,
    };
  }

  /**
   * The top of a board, and `me`'s row when they are on it. With `friends` (account ids), the board
   * holds only them and `me`.
   */
  async ranking(board: string, me: string, friends?: string[]): Promise<Ranking> {
    const known = getGame(board) || serverGames.some((g) => g.manifest.id === board);
    if (board !== CORE_BOARD && !known) throw new StatsError('Không có bảng xếp hạng này');
    return this.rankingOf(board, boardStat(board), me, friends && [...friends, me]);
  }

  /** `ranking` of any stat of a Game, shown as `board`; with `among`, only those accounts'. */
  private async rankingOf(
    board: string,
    { gameId, name }: { gameId: string; name: string },
    me: string,
    among?: string[],
  ): Promise<Ranking> {
    const top = await this.store.top(gameId, name, RANKING_LIMIT, among);
    const entries = await Promise.all(
      top.map(({ userId, value }) =>
        this.entry(userId, value, top.findIndex((row) => row.value === value) + 1),
      ),
    );
    let mine = entries.find((e) => e.id === me) ?? null;
    if (!mine) {
      const value = countOf(await this.store.counts(me), gameId, name);
      if (value > 0) {
        const above = await this.store.above(gameId, name, value, among);
        mine = await this.entry(me, value, above + 1);
      }
    }
    return { board, entries, me: mine };
  }

  private async entry(userId: string, value: number, rank: number): Promise<RankingEntry> {
    const user = await this.accounts.userById(userId);
    return {
      rank,
      id: userId,
      name: user?.name ?? 'Người chơi',
      avatar: user?.avatar ?? '',
      frame: user?.frame ?? '',
      value,
    };
  }
}

const countOf = (rows: StatRow[], gameId: string, name: string) =>
  rows.find((r) => r.gameId === gameId && r.name === name)?.value ?? 0;

/** A stat summed over every game (the core board's experience aside). */
const total = (rows: StatRow[], name: string) =>
  rows.filter((r) => r.gameId !== CORE_BOARD && r.name === name).reduce((n, r) => n + r.value, 0);

/** The games the account has played. */
const boardsOf = (rows: StatRow[]) =>
  rows.filter((r) => r.gameId !== CORE_BOARD && r.name === 'played').map((r) => r.gameId);
