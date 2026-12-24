import { describe, expect, it } from 'vitest';
import { createNewsMemory, NEWS_KEY } from './news.js';

function fakeStorage(saved?: string) {
  const values = new Map(saved === undefined ? [] : [[NEWS_KEY, saved]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const NOTHING = { read: [], met: [], quietDay: null };

describe('createNewsMemory', () => {
  it('keeps what was read, met and hushed', () => {
    const storage = fakeStorage();
    const memory = createNewsMemory(storage);
    memory.meet(['a', 'b']);
    memory.meet(['b', 'c']);
    memory.read('a');
    memory.read('a');
    memory.hush('2026-12-24');
    expect(createNewsMemory(storage).getState()).toEqual({
      read: ['a'],
      met: ['a', 'b', 'c'],
      quietDay: '2026-12-24',
    });
    memory.hush(null);
    expect(createNewsMemory(storage).getState().quietDay).toBeNull();
  });

  it('tells listeners only of changes', () => {
    const memory = createNewsMemory();
    let calls = 0;
    const stop = memory.subscribe(() => calls++);
    memory.read('a');
    memory.read('a');
    memory.meet([]);
    expect(calls).toBe(1);
    stop();
    memory.read('b');
    expect(calls).toBe(1);
  });

  it.each(['{', 'null', '7', '[]', '{"read":7,"met":{},"quietDay":3}'])(
    'takes unreadable storage (%s) as nothing seen',
    (saved) => {
      expect(createNewsMemory(fakeStorage(saved)).getState()).toEqual(NOTHING);
    },
  );

  it('works while storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    const memory = createNewsMemory({ getItem: blocked, setItem: blocked });
    memory.read('a');
    expect(memory.getState()).toEqual({ ...NOTHING, read: ['a'] });
  });
});
