import { z } from 'zod';
import type { User } from './protocol.js';

/**
 * Accounts: a username + password that identifies a player across devices. The username is
 * unique and fixed; the display name (shown in games) can repeat and change at any time.
 * Server and web both validate with these schemas so the error messages match.
 */

/**
 * Round, frameless pictures (`avatar-<id>.webp`); the app draws the player's frame over them.
 * Append new ones at the end: the order is the order of the picker.
 */
export const AVATARS = [
  'long',
  'cat',
  'dog',
  'fox',
  'panda',
  'frog',
  'tiger',
  'rabbit',
  'bear',
  'koala',
  'monkey',
  'pig',
  'hamster',
  'lion',
  'unicorn',
  'penguin',
  'owl',
  'chick',
  'octopus',
  'alien',
  'ghost',
  'harbour',
  'nam',
  'scout',
  'odango',
  'scholar',
  'ronin',
  'neko',
  'mage',
  'idol',
  'ninja',
  'oni',
  'prince',
  'lotus',
  'android',
] as const;
export type Avatar = (typeof AVATARS)[number];

/** Avatars taken out of the picker → the one that replaces each, for accounts that still have it. */
const RETIRED_AVATARS = {
  boy: 'scout',
  girl: 'odango',
  dang: 'scholar',
} as const satisfies Record<string, Avatar>;
type RetiredAvatar = keyof typeof RETIRED_AVATARS;
const RETIRED_IDS = Object.keys(RETIRED_AVATARS) as RetiredAvatar[];

/** The avatar to show for a stored id: itself, a retired one's replacement, or the default. */
export function currentAvatar(id: string): Avatar {
  const kept = AVATARS.find((avatar) => avatar === id);
  const retired = RETIRED_IDS.find((avatar) => avatar === id);
  return kept ?? (retired ? RETIRED_AVATARS[retired] : DEFAULT_AVATAR);
}

/** Avatar choices a new account picks from. */
export const STARTER_AVATARS = [
  'harbour',
  'scout',
  'odango',
  'cat',
] as const satisfies readonly Avatar[];
export const DEFAULT_AVATAR: Avatar = 'harbour';
const STARTER_AVATAR_SET: ReadonlySet<string> = new Set(STARTER_AVATARS);

/** Rings drawn around any avatar (`frame-<id>.webp`), picked separately from it. */
export const FRAMES = [
  'gold',
  'silver',
  'bronze',
  'jade',
  'sapphire',
  'ruby',
  'amethyst',
  'rose',
  'coral',
  'turquoise',
  'obsidian',
] as const;
export type Frame = (typeof FRAMES)[number];
export const DEFAULT_FRAME: Frame = 'gold';
export const STARTER_FRAMES = ['gold', 'silver', 'bronze'] as const satisfies readonly Frame[];
const STARTER_FRAME_SET: ReadonlySet<string> = new Set(STARTER_FRAMES);

/** Card backs (`card-back-<id>.webp` in the client's SDK). */
export const CARD_BACKS = ['lattice', 'lotus'] as const;
export type CardBack = (typeof CARD_BACKS)[number];
export const DEFAULT_CARD_BACK: CardBack = 'lattice';

/** Letters and digits only. Stored lowercase, so "Minh" and "minh" are the same account. */
export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Tên đăng nhập cần ít nhất 3 ký tự')
  .max(20, 'Tên đăng nhập tối đa 20 ký tự')
  .regex(/^[A-Za-z0-9]+$/, 'Tên đăng nhập chỉ gồm chữ không dấu và số')
  .transform((s) => s.toLowerCase());

export const passwordSchema = z
  .string()
  .min(6, 'Mật khẩu cần ít nhất 6 ký tự')
  .max(100, 'Mật khẩu tối đa 100 ký tự');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Bạn cần nhập tên')
  .max(20, 'Tên tối đa 20 ký tự');

/** A page or server of the version before may still send a retired avatar: it reads as its replacement. */
export const avatarSchema = z.enum([...AVATARS, ...RETIRED_IDS]).transform(currentAvatar);
export const frameSchema = z.enum(FRAMES);
export const starterAvatarSchema = avatarSchema.refine(
  (avatar) => STARTER_AVATAR_SET.has(avatar),
  'Ảnh đại diện này chưa có, hãy chọn ảnh miễn phí',
);
export const starterFrameSchema = frameSchema.refine(
  (frame) => STARTER_FRAME_SET.has(frame),
  'Khung này chưa có, hãy chọn khung miễn phí',
);

export const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  name: displayNameSchema,
  avatar: starterAvatarSchema,
  frame: starterFrameSchema.default(DEFAULT_FRAME),
});

/** What turns a guest into an account that can log in anywhere (`account:claim`). */
export const claimSchema = registerSchema.pick({ username: true, password: true });

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase(),
  password: z.string(),
});

/** `account:password`: the password now, and the one to have instead. */
export const passwordChangeSchema = z.object({
  current: z.string(),
  next: passwordSchema,
});

/** `frame` is optional so an older page that doesn't know frames keeps the player's frame. */
export const profileSchema = z.object({
  name: displayNameSchema,
  avatar: avatarSchema,
  frame: frameSchema.optional(),
});

export type RegisterRequest = z.input<typeof registerSchema>;
export type LoginRequest = z.input<typeof loginSchema>;
export type ProfileUpdate = z.input<typeof profileSchema>;

/** Reply of POST /api/auth/register, /api/auth/login and /api/auth/guest. */
export interface AuthResponse {
  /** Send with `auth:token` after connecting to /ws. Kept on the device. */
  token: string;
  user: User;
}

/** First message of a zod error, for showing to the player. */
export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? 'Dữ liệu không hợp lệ';
}
