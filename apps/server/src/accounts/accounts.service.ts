import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthResponse,
  claimSchema,
  DEFAULT_AVATAR,
  DEFAULT_FRAME,
  displayNameSchema,
  firstIssue,
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  registerSchema,
  STARTER_AVATARS,
  type User,
} from '@xomdao/shared';
import type { AccountsStore } from './accounts.store.js';
import { LoginGuard } from './login-guard.js';

export class AccountError extends Error {}

/** Too many wrong passwords: no password is checked until the wait is over. */
export class TooManyTriesError extends AccountError {
  constructor(waitMs: number) {
    const seconds = Math.ceil(waitMs / 1000);
    const wait = seconds < 60 ? `${seconds} giây` : `${Math.ceil(seconds / 60)} phút`;
    super(`Sai mật khẩu quá nhiều lần, thử lại sau ${wait}`);
  }
}

export const ACCOUNTS_STORE = Symbol('ACCOUNTS_STORE');

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

/** The database only keeps a hash of each login token, so a leaked table can't log anyone in. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Username + password accounts. No email, no password reset: someone who forgets their
 * password just makes a new account. A login token is issued per browser and never expires.
 */
@Injectable()
export class AccountsService {
  private readonly guard = new LoginGuard();

  constructor(@Inject(ACCOUNTS_STORE) private readonly store: AccountsStore) {}

  async register(input: unknown): Promise<AuthResponse> {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) throw new AccountError(firstIssue(parsed.error));
    const { password, ...rest } = parsed.data;
    const user = await this.store.createUser({
      ...rest,
      passwordHash: await hashPassword(password),
    });
    if (!user) throw new AccountError('Tên đăng nhập này đã có người dùng');
    return this.startSession(user);
  }

  /**
   * A guest: a new account with only a display name. Its username (`khach…`) and password are
   * random and never shown, so the login token is the only way back in until the player claims it.
   */
  async guest(input: unknown): Promise<AuthResponse> {
    const name = displayNameSchema.safeParse(input);
    if (!name.success) throw new AccountError(firstIssue(name.error));
    for (let tries = 0; tries < 5; tries++) {
      const username = `khach${randomBytes(8).toString('hex').slice(0, 12)}`;
      const passwordHash = await hashPassword(randomBytes(24).toString('hex'));
      const user = await this.store.createUser({
        username,
        passwordHash,
        name: name.data,
        avatar: STARTER_AVATARS[randomInt(STARTER_AVATARS.length)] ?? DEFAULT_AVATAR,
        frame: DEFAULT_FRAME,
        guest: true,
      });
      if (user) return this.startSession(user);
    }
    throw new AccountError('Không tạo được tài khoản khách, thử lại sau');
  }

  /** A guest picks a username and password: the same account, with a way back in. */
  async claim(userId: string, input: unknown): Promise<User> {
    const parsed = claimSchema.safeParse(input);
    if (!parsed.success) throw new AccountError(firstIssue(parsed.error));
    if (!(await this.store.userById(userId))?.guest)
      throw new AccountError('Tài khoản này đã có mật khẩu');
    const { username, password } = parsed.data;
    const user = await this.store.claimGuest(userId, username, await hashPassword(password));
    if (!user) throw new AccountError('Tên đăng nhập này đã có người dùng');
    return user;
  }

  /** `ip` is where the request comes from, for slowing down guesses. */
  async login(input: unknown, ip: string): Promise<AuthResponse> {
    const parsed = loginSchema.safeParse(input);
    const user = parsed.success
      ? await this.checkLogin(parsed.data.username, parsed.data.password, ip)
      : null;
    if (!user) throw new AccountError('Sai tên đăng nhập hoặc mật khẩu');
    return this.startSession(user);
  }

  /** Changes the password and logs out everywhere but the session of `token`. */
  async changePassword(userId: string, input: unknown, token: string, ip: string) {
    const parsed = passwordChangeSchema.safeParse(input);
    if (!parsed.success) throw new AccountError(firstIssue(parsed.error));
    const { current, next } = parsed.data;
    const username = (await this.store.userById(userId))?.username;
    if (!username || !(await this.checkLogin(username, current, ip))) {
      throw new AccountError('Mật khẩu hiện tại không đúng');
    }
    if (next === current) throw new AccountError('Mật khẩu mới phải khác mật khẩu hiện tại');
    await this.store.changePassword(userId, await hashPassword(next), hashToken(token));
  }

  async logout(token: string) {
    await this.store.deleteSession(hashToken(token));
  }

  /** The user a login token belongs to, or `null`. */
  async authenticate(token: unknown): Promise<User | null> {
    if (typeof token !== 'string' || !token) return null;
    return this.store.userBySession(hashToken(token));
  }

  async updateProfile(userId: string, input: unknown): Promise<User> {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) throw new AccountError(firstIssue(parsed.error));
    const user = await this.store.updateProfile(userId, parsed.data);
    if (!user) throw new AccountError('Không tìm thấy tài khoản');
    return user;
  }

  /** An account by id, or `null`. */
  userById(userId: string): Promise<User | null> {
    return this.store.userById(userId);
  }

  /** An account by its username (any case, spaces trimmed), or `null`. */
  async userByUsername(username: string): Promise<User | null> {
    const wanted = username.trim().toLowerCase();
    if (!wanted) return null;
    return (await this.store.findLogin(wanted))?.user ?? null;
  }

  /** The account `username` if `password` is its own; throws when there were too many wrong ones. */
  private async checkLogin(username: string, password: string, ip: string): Promise<User | null> {
    const wait = this.guard.wait(username, ip);
    if (wait > 0) throw new TooManyTriesError(wait);
    const right = this.guard.take(username, ip);
    const found = await this.store.findLogin(username);
    if (!found || !(await checkPassword(password, found.passwordHash))) return null;
    right();
    return found.user;
  }

  private async startSession(user: User): Promise<AuthResponse> {
    const token = randomBytes(32).toString('base64url');
    await this.store.createSession(hashToken(token), user.id);
    return { token, user };
  }
}
