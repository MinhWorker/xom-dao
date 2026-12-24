import { Module } from '@nestjs/common';
import { SavesModule } from '../saves/saves.module.js';
import { DailyService } from './daily.service.js';

@Module({ imports: [SavesModule], providers: [DailyService], exports: [DailyService] })
export class DailyModule {}
