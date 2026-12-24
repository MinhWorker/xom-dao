import { describe, expect, it } from 'vitest';
import { createRecentGames, RECENT_KEY } from './recent.js';

function memory(initial?: string) {
  const store = new Map<string, string>();
  if (initial !== undefined) store.set(RECENT_KEY, initial);
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
}

describe('recent games', () => {
  it('lists the Game played last first, each once', () => {
    const recent = createRecentGames(memory());
    for (const id of ['caro', 'ban-trung', 'caro']) recent.add(id);
    expect(recent.list()).toEqual(['caro', 'ban-trung']);
  });

  it('comes back from storage, holding only the latest eight', () => {
    const storage = memory();
    const recent = createRecentGames(storage);
    for (let n = 1; n <= 10; n++) recent.add(`g${n}`);
    const again = createRecentGames(storage).list();
    expect(again).toHaveLength(8);
    expect(again[0]).toBe('g10');
  });

  it('starts empty from storage it cannot use', () => {
    expect(createRecentGames(memory('{oops')).list()).toEqual([]);
    expect(createRecentGames(memory('{"a":1}')).list()).toEqual([]);
    expect(createRecentGames().list()).toEqual([]);
  });
});
