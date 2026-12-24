import { Module } from '@nestjs/common';
import { DailyModule } from '../daily/daily.module.js';
import { devModeProvider } from '../dev/dev-mode.js';
import { GameHostModule } from '../game-host/game-host.module.js';
import { RoomsController } from './rooms.controller.js';
import { RoomsGateway } from './rooms.gateway.js';
import { RoomsService } from './rooms.service.js';
import { WsGateway } from './ws.gateway.js';

@Module({
  imports: [GameHostModule, DailyModule],
  controllers: [RoomsController],
  providers: [devModeProvider, RoomsService, RoomsGateway, WsGateway],
})
export class RoomsModule {}
