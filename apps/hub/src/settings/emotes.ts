import { useSyncExternalStore } from 'react';

export const EMOTES_KEY = 'xomdao.emotes';

export interface EmotesHiddenStore {
  /** The player does not want to see the others' emotes. */
  getState(): boolean;
  set(hidden: boolean): void;
  subscribe(listener: () => void): () => void;
}

/** Whether the others' emotes are hidden, kept in storage; shown unless the player said otherwise. */
export function createEmotesHidden(
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): EmotesHiddenStore {
  const listeners = new Set<() => void>();
  let hidden = false;
  try {
    hidden = storage?.getItem(EMOTES_KEY) === 'hidden';
  } catch {}
  return {
    getState: () => hidden,
    set(next) {
      if (next === hidden) return;
      hidden = next;
      try {
        storage?.setItem(EMOTES_KEY, hidden ? 'hidden' : 'shown');
      } catch {
        // Storage can be blocked; the choice then lasts until the page closes.
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function pageStorage() {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

/** The page's one choice. */
export const emotesHidden = createEmotesHidden(pageStorage());

export const useEmotesHidden = () =>
  useSyncExternalStore(emotesHidden.subscribe, emotesHidden.getState);
