import { Inject, Injectable } from '@nestjs/common';
import type { GameSave, OpenedSave } from '@xomdao/sdk';
import type { SaveInfo } from '@xomdao/shared';
import { StatsService } from '../stats/stats.service.js';
import type { SavesStore, StoredSave } from './saves.store.js';

export const SAVES_STORE = Symbol('SAVES_STORE');

/**
 * Bản lưu: one run per account and solo Game (`solo_saves`), so the player can go on later.
 *
 * `keep` and `drop` return at once and are written in the order they were asked for; reading waits
 * for them, so a run left and opened again at once is the one just left. A kept run's score counts
 * for the player's best.
 */
@Injectable()
export class SavesService {
  /** The last write of each account and Game still under way. */
  private readonly writes = new Map<string, Promise<void>>();

  constructor(
    @Inject(SAVES_STORE) private readonly store: SavesStore,
    private readonly stats: StatsService,
  ) {}

  keep(userId: string, gameId: string, { data, score }: GameSave) {
    const save = { data, score: Math.min(2_147_483_647, Math.floor(score)), savedAt: new Date() };
    this.write(userId, gameId, async () => {
      await this.store.put(userId, gameId, save);
      await this.stats.recordBest(userId, gameId, save.score);
    });
  }

  drop(userId: string, gameId: string) {
    this.write(userId, gameId, () => this.store.remove(userId, gameId));
  }

  /** The run to go on with. */
  async open(userId: string, gameId: string): Promise<OpenedSave | null> {
    const save = await this.read(userId, gameId);
    return save && { data: save.data, awayMs: Date.now() - save.savedAt.getTime() };
  }

  /** What the Hub shows of it. */
  async info(userId: string, gameId: string): Promise<SaveInfo | null> {
    const save = await this.read(userId, gameId);
    return save && { score: save.score, savedAt: save.savedAt.getTime() };
  }

  /** Waits for every write asked for so far. */
  async flush() {
    await Promise.all(this.writes.values());
  }

  private async read(userId: string, gameId: string): Promise<StoredSave | null> {
    await this.writes.get(`${userId} ${gameId}`);
    return this.store.get(userId, gameId);
  }

  private write(userId: string, gameId: string, change: () => Promise<void>) {
    const key = `${userId} ${gameId}`;
    const done = (this.writes.get(key) ?? Promise.resolve())
      .then(change)
      .catch((error: unknown) => console.error(`Saving ${gameId} of ${userId} failed:`, error))
      .finally(() => {
        if (this.writes.get(key) === done) this.writes.delete(key);
      });
    this.writes.set(key, done);
  }
}
