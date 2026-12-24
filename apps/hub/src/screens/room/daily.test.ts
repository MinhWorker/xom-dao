// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { dayLabel, shareText } from './daily.js';

const game = { id: 'ban-trung', name: 'Bắn Trứng' };

describe("a day's challenge", () => {
  it('names its day the Vietnamese way', () => {
    expect(dayLabel('2026-12-25')).toBe('25/12');
    expect(dayLabel('2027-01-05')).toBe('5/1');
  });

  it('is shared with the score, the rank and a link to it', () => {
    const run = { day: '2026-12-25', score: 12340 };
    expect(shareText({ ...run, rank: 2 }, game, 'https://xom.dao')).toBe(
      'Thử thách Bắn Trứng 25/12\n🎯 12.340 điểm · hạng 2\nhttps://xom.dao/daily/ban-trung',
    );
    expect(shareText(run, game, '')).toContain('🎯 12.340 điểm\n');
  });
});
