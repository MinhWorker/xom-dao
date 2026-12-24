import { Controller, Get, Param } from '@nestjs/common';
import type { RoomPreviewReply } from '@xomdao/shared';
import { RoomsService } from './rooms.service.js';

@Controller('api/rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  /** Who hosts a Room and what it plays, for someone who opened its link and has not logged in. */
  @Get(':code')
  preview(@Param('code') code: string): RoomPreviewReply {
    return { room: this.rooms.preview(code) };
  }
}
