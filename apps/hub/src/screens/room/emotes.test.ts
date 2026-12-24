import { describe, expect, it } from 'vitest';
import { createEmotesHidden, EMOTES_KEY } from '../../settings/emotes.js';
import { EMOTES, emoteBubbles } from './emotes.js';

const seats = [
  { id: 'u1', name: 'Minh', avatar: 'scout', frame: 'gold', connected: true },
  null,
  { id: 'u2', name: 'Lan', connected: true },
];
const shown = [
  { key: 1, playerId: 'u2', emote: 'clap' as const },
  { key: 2, playerId: 'u1', emote: 'cry' as const },
  { key: 3, playerId: 'gone', emote: 'cry' as const },
];

describe('emotes', () => {
  it('have words, a picture and a still one each', () => {
    expect(EMOTES).toHaveLength(8);
    for (const { words, src, still } of EMOTES) {
      expect(words).not.toBe('');
      expect(src).toMatch(/\.webp/);
      expect(still).toMatch(/-still.*\.webp/);
    }
  });

  it('name who sent them and skip those who left', () => {
    expect(emoteBubbles(shown, seats, 'u1', false)).toMatchObject([
      { key: 1, id: 'clap', name: 'Lan', mine: false },
      { key: 2, id: 'cry', name: 'Bạn', member: { avatar: 'scout' }, mine: true },
    ]);
  });

  it('keep only your own while the others are hidden', () => {
    expect(emoteBubbles(shown, seats, 'u1', true).map((b) => b.key)).toEqual([2]);
  });

  it('remember that they are hidden', () => {
    const saved = new Map<string, string>();
    const storage = {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
    };
    const store = createEmotesHidden(storage);
    expect(store.getState()).toBe(false);
    store.set(true);
    expect(saved.has(EMOTES_KEY)).toBe(true);
    expect(createEmotesHidden(storage).getState()).toBe(true);
  });
});
