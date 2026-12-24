import { useSyncExternalStore } from 'react';
import type { NewsMemory } from '../news/news.js';

export interface NewsMemoryStore {
  getState(): NewsMemory;
  /** The page of entry `id` is on screen. */
  read(id: string): void;
  /** These entries are in the open list. */
  meet(ids: readonly string[]): void;
  /** Keeps the panel from opening by itself on `day`; `null` lets it again. */
  hush(day: string | null): void;
  subscribe(listener: () => void): () => void;
}

export const NEWS_KEY = 'xomdao.news';

const names = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];

/** What the player has seen of the news, kept in storage; unreadable storage means nothing yet. */
export function createNewsMemory(storage?: Pick<Storage, 'getItem' | 'setItem'>): NewsMemoryStore {
  const listeners = new Set<() => void>();
  const load = (): NewsMemory => {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(NEWS_KEY) ?? '{}');
      const { read, met, quietDay } = (
        typeof saved === 'object' && saved !== null ? saved : {}
      ) as Partial<Record<keyof NewsMemory, unknown>>;
      return {
        read: names(read),
        met: names(met),
        quietDay: typeof quietDay === 'string' ? quietDay : null,
      };
    } catch {
      return { read: [], met: [], quietDay: null };
    }
  };
  let state = load();
  const set = (patch: Partial<NewsMemory>) => {
    state = { ...state, ...patch };
    try {
      storage?.setItem(NEWS_KEY, JSON.stringify(state));
    } catch {
      // Storage can be blocked; what was seen is then known until the page closes.
    }
    for (const listener of listeners) listener();
  };
  return {
    getState: () => state,
    read(id) {
      if (!state.read.includes(id)) set({ read: [...state.read, id] });
    },
    meet(ids) {
      const fresh = ids.filter((id) => !state.met.includes(id));
      if (fresh.length) set({ met: [...state.met, ...fresh] });
    },
    hush(day) {
      if (day !== state.quietDay) set({ quietDay: day });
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

/** The page's one memory of the news. */
export const newsMemory = createNewsMemory(pageStorage());

export const useNewsMemory = () => useSyncExternalStore(newsMemory.subscribe, newsMemory.getState);
