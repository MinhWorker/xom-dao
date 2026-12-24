import { describe, expect, it } from 'vitest';
import { AVATARS, avatarSchema, currentAvatar, DEFAULT_AVATAR } from './account.js';

describe('avatars', () => {
  it('shows a retired avatar as its replacement, everywhere it can come from', () => {
    for (const [retired, now] of [
      ['boy', 'scout'],
      ['girl', 'odango'],
      ['dang', 'scholar'],
    ] as const) {
      expect(AVATARS).not.toContain(retired);
      expect(currentAvatar(retired)).toBe(now);
      expect(avatarSchema.parse(retired)).toBe(now);
    }
  });

  it('keeps an avatar that is still there and refuses an unknown one', () => {
    for (const id of AVATARS) {
      expect(currentAvatar(id)).toBe(id);
      expect(avatarSchema.parse(id)).toBe(id);
    }
    expect(currentAvatar('nobody')).toBe(DEFAULT_AVATAR);
    expect(avatarSchema.safeParse('nobody').success).toBe(false);
  });
});
