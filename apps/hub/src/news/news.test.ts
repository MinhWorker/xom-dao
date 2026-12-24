import { describe, expect, it } from 'vitest';
import { ENTRIES } from './entries.js';
import { pictureUrl } from './index.js';
import {
  dateLabel,
  firstEntry,
  localDay,
  type NewsEntry,
  type NewsMemory,
  opensItself,
  shownEntries,
} from './news.js';

const entry = (id: string, gameId?: string): NewsEntry => ({
  id,
  kind: 'Game mới',
  title: id,
  date: '2026-12-24',
  gameId,
  pictures: [{ files: ['x'], alt: 'x' }],
  body: [],
});
const memory = (patch: Partial<NewsMemory> = {}): NewsMemory => ({
  read: [],
  met: [],
  quietDay: null,
  ...patch,
});
const TODAY = '2026-12-24';

describe('shownEntries', () => {
  it('leaves out the entries of Games this build does not have', () => {
    const entries = [entry('all'), entry('a', 'caro'), entry('b', 'gone')];
    expect(shownEntries(entries, (id) => id === 'caro').map(({ id }) => id)).toEqual(['all', 'a']);
  });
});

describe('firstEntry', () => {
  const entries = [entry('a'), entry('b')];

  it('is the first unread entry', () => {
    expect(firstEntry(entries, memory({ read: ['a'] }))?.id).toBe('b');
  });

  it('is the newest when all are read, and nothing without entries', () => {
    expect(firstEntry(entries, memory({ read: ['a', 'b'] }))?.id).toBe('a');
    expect(firstEntry([], memory())).toBeUndefined();
  });
});

describe('opensItself', () => {
  const entries = [entry('a'), entry('b')];

  it('opens on any day that is not quiet, read or not', () => {
    expect(opensItself(entries, memory({ met: ['a', 'b'], read: ['a', 'b'] }), TODAY)).toBe(true);
    expect(opensItself(entries, memory({ met: ['a', 'b'], quietDay: '2026-12-23' }), TODAY)).toBe(
      true,
    );
  });

  it('stays shut on a quiet day, unread entries included', () => {
    expect(opensItself(entries, memory({ met: ['a', 'b'], quietDay: TODAY }), TODAY)).toBe(false);
  });

  it('opens on a quiet day for an entry the player never met', () => {
    expect(opensItself(entries, memory({ met: ['b'], quietDay: TODAY }), TODAY)).toBe(true);
  });

  it('stays shut without entries', () => {
    expect(opensItself([], memory(), TODAY)).toBe(false);
  });
});

describe('days', () => {
  it('takes the day where the player is', () => {
    expect(localDay(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(localDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('writes a date the Vietnamese way', () => {
    expect(dateLabel('2026-12-24')).toBe('24/12/2026');
  });
});

describe('the entries', () => {
  const ids = ENTRIES.map(({ id }) => id);

  it('have ids of their own and go from the newest to the oldest', () => {
    expect(new Set(ids).size).toBe(ids.length);
    const dates = ENTRIES.map(({ date }) => date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('name pictures, Games and entries that exist', () => {
    const games = Object.keys(import.meta.glob('../../../../games/*/manifest.ts')).map((path) =>
      path.split('/').at(-2),
    );
    for (const { pictures, gameId, body } of ENTRIES) {
      for (const name of pictures.flatMap(({ files }) => files)) {
        expect(pictureUrl(name), name).toBeTruthy();
      }
      if (gameId) expect(games).toContain(gameId);
      for (const block of body) {
        if (block.kind === 'entries') expect(ids).toEqual(expect.arrayContaining(block.ids));
      }
    }
  });
});
