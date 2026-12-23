import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import { soloSaves } from '../db/schema.js';

export interface StoredSave {
  data: unknown;
  score: number;
  savedAt: Date;
}

/** Where solo Games' runs live: Postgres in real use, memory when there is no DATABASE_URL. */
export interface SavesStore {
  get(userId: string, gameId: string): Promise<StoredSave | null>;
  put(userId: string, gameId: string, save: StoredSave): Promise<void>;
  remove(userId: string, gameId: string): Promise<void>;
}

export class PgSavesStore implements SavesStore {
  constructor(private readonly db: Db) {}

  async get(userId: string, gameId: string) {
    const [row] = await this.db
      .select({ data: soloSaves.data, score: soloSaves.score, savedAt: soloSaves.savedAt })
      .from(soloSaves)
      .where(and(eq(soloSaves.userId, userId), eq(soloSaves.gameId, gameId)));
    return row ?? null;
  }

  async put(userId: string, gameId: string, save: StoredSave) {
    await this.db
      .insert(soloSaves)
      .values({ userId, gameId, ...save })
      .onConflictDoUpdate({ target: [soloSaves.userId, soloSaves.gameId], set: save });
  }

  async remove(userId: string, gameId: string) {
    await this.db
      .delete(soloSaves)
      .where(and(eq(soloSaves.userId, userId), eq(soloSaves.gameId, gameId)));
  }
}

/** Used by tests and when the server runs without a database (saves vanish on restart). */
export class MemorySavesStore implements SavesStore {
  private readonly saves = new Map<string, StoredSave>();

  async get(userId: string, gameId: string) {
    return structuredClone(this.saves.get(`${userId} ${gameId}`) ?? null);
  }

  async put(userId: string, gameId: string, save: StoredSave) {
    this.saves.set(`${userId} ${gameId}`, structuredClone(save));
  }

  async remove(userId: string, gameId: string) {
    this.saves.delete(`${userId} ${gameId}`);
  }
}
