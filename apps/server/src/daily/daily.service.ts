import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { OpenedSave } from '@xomdao/sdk';
import type { DailyInfo } from '@xomdao/shared';
import { SavesService } from '../saves/saves.service.js';
import { StatsService } from '../stats/stats.service.js';

export class DailyError extends Error {}

/** Vietnam is 7 hours ahead of UTC all year. */
const VIETNAM_MS = 7 * 60 * 60 * 1000;

/** The day in Vietnam, "2026-12-25": a new challenge comes at midnight there. */
export const dayOf = (at: number) => new Date(at + VIETNAM_MS).toISOString().slice(0, 10);

/** The seed (32 bits) everyone plays a Game's challenge of `day` on. */
export const seedOf = (gameId: string, day: string) =>
  createHash('sha256').update(`${gameId} ${day}`).digest().readUInt32BE(0);

/**
 * Thử thách hôm nay: one run a day of a solo Game, on the same seed for everyone. The run is saved
 * and ranked apart from the player's other runs; it belongs to the day it began.
 */
@Injectable()
export class DailyService {
  constructor(
    private readonly saves: SavesService,
    private readonly stats: StatsService,
  ) {}

  /** The player's run of today, to begin or go on with; refused once it is over. */
  async open(
    userId: string,
    gameId: string,
  ): Promise<{ day: string; seed: number; save: OpenedSave | null }> {
    const day = dayOf(Date.now());
    const save = await this.saves.open(userId, gameId, day);
    if (!save && (await this.stats.dailyScore(userId, gameId, day)) !== null) {
      throw new DailyError('Bạn đã chơi thử thách hôm nay');
    }
    return { day, seed: seedOf(gameId, day), save };
  }

  /** How the player stands in the challenge of a day (today's by default), and its board. */
  async info(userId: string, gameId: string, day = dayOf(Date.now())): Promise<DailyInfo> {
    const save = await this.saves.info(userId, gameId, day);
    const score = await this.stats.dailyScore(userId, gameId, day);
    const ranking = await this.stats.dailyRanking(gameId, day, userId);
    return { day, save, score: save ? null : score, ranking };
  }
}
