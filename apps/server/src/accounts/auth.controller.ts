import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { AccountError, AccountsService, TooManyTriesError } from './accounts.service.js';
import { clientIp } from './client-ip.js';

/** Register / login over HTTP; the returned token then authenticates the socket. */
@Controller('api/auth')
export class AuthController {
  constructor(private readonly accounts: AccountsService) {}

  @Post('register')
  register(@Body() body: unknown) {
    return this.run(() => this.accounts.register(body));
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown, @Req() req: IncomingMessage) {
    return this.run(() => this.accounts.login(body, clientIp(req)));
  }

  /** A new guest account from `{ name }` alone. */
  @Post('guest')
  guest(@Body() body: { name?: unknown } | undefined) {
    return this.run(() => this.accounts.guest(body?.name));
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Headers('authorization') auth = '') {
    await this.accounts.logout(auth.replace(/^Bearer /, ''));
    return { ok: true };
  }

  /** Account errors become 400 (429 for a wait) `{ message }` (Vietnamese, shown to the player). */
  private async run<T>(fn: () => Promise<T>) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof TooManyTriesError)
        throw new HttpException({ message: err.message }, HttpStatus.TOO_MANY_REQUESTS);
      if (err instanceof AccountError) throw new BadRequestException(err.message);
      throw err;
    }
  }
}
