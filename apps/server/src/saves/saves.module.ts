import { Module } from '@nestjs/common';
import { DB, type Db } from '../db/db.module.js';
import { SAVES_STORE, SavesService } from './saves.service.js';
import { MemorySavesStore, PgSavesStore } from './saves.store.js';

@Module({
  providers: [
    {
      provide: SAVES_STORE,
      inject: [DB],
      useFactory: (db: Db | null) => (db ? new PgSavesStore(db) : new MemorySavesStore()),
    },
    SavesService,
  ],
  exports: [SavesService],
})
export class SavesModule {}
