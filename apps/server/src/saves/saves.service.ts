import { Inject, Injectable } from '@nestjs/common';
import type { GameSave, OpenedSave } from '@xomdao/sdk';
import type { SaveInfo } from '@xomdao/shared';
import { StatsService } from '../stats/stats.service.js';
import type { SavesStore, StoredSave } from './saves.store.js';

export const SAVES_STORE = Symbol('SAVES_STORE');

/** A run of a day's challenge as it is stored. */
interface DailySave {
  day: string;
  run: unknown;
}

/** Where a run is stored under: no Game's id has an `@`. */
const slotOf = (gameId: string, day?: string) => (day ? `${gameId}@daily` : gameId);

/**
 * Bản lưu: one run per account and solo Game (`solo_saves`), so the player can go on later.
 *
 * `keep` and `drop` return at once and are written in the order they were asked for; reading waits
 * for them, so a run left and opened again at once is the one just left. A kept run's score counts
 * for the player's best.
 *
 * With `day`, each is about the player's run of that day's challenge, one per Game beside the other: a
 * run of another day is no longer there.
 */
@Injectable()
export class SavesService {
  /** The last write of each account and Game still under way. */
  private readonly writes = new Map<string, Promise<void>>();

  constructor(
    @Inject(SAVES_STORE) private readonly store: SavesStore,
    private readonly stats: StatsService,
  ) {}

  keep(userId: string, gameId: string, { data, score }: GameSave, day?: string) {
    const kept: unknown = day ? ({ day, run: data } satisfies DailySave) : data;
    const save = {
      data: kept,
      score: Math.min(2_147_483_647, Math.floor(score)),
      savedAt: new Date(),
    };
    const slot = slotOf(gameId, day);
    this.write(userId, slot, async () => {
      await this.store.put(userId, slot, save);
      await this.stats.recordBest(userId, gameId, save.score, day);
    });
  }

  drop(userId: string, gameId: string, day?: string) {
    const slot = slotOf(gameId, day);
    this.write(userId, slot, () => this.store.remove(userId, slot));
  }

  /** The run to go on with. */
  async open(userId: string, gameId: string, day?: string): Promise<OpenedSave | null> {
    const save = await this.read(userId, gameId, day);
    return save && { data: save.data, awayMs: Date.now() - save.savedAt.getTime() };
  }

  /** What the Hub shows of it. */
  async info(userId: string, gameId: string, day?: string): Promise<SaveInfo | null> {
    const save = await this.read(userId, gameId, day);
    return save && { score: save.score, savedAt: save.savedAt.getTime() };
  }

  /** Waits for every write asked for so far. */
  async flush() {
    await Promise.all(this.writes.values());
  }

  private async read(userId: string, gameId: string, day?: string): Promise<StoredSave | null> {
    const slot = slotOf(gameId, day);
    await this.writes.get(`${userId} ${slot}`);
    const save = await this.store.get(userId, slot);
    if (!save || !day) return save;
    const daily = save.data as DailySave;
    return daily.day === day ? { ...save, data: daily.run } : null;
  }

  private write(userId: string, slot: string, change: () => Promise<void>) {
    const key = `${userId} ${slot}`;
    const done = (this.writes.get(key) ?? Promise.resolve())
      .then(change)
      .catch((error: unknown) => console.error(`Saving ${slot} of ${userId} failed:`, error))
      .finally(() => {
        if (this.writes.get(key) === done) this.writes.delete(key);
      });
    this.writes.set(key, done);
  }
}
