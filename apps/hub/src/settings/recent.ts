export const RECENT_KEY = 'xomdao.recent';

/** More than the Sea chart shows, so a Game that leaves the build does not leave a gap. */
const KEPT = 8;

export interface RecentGames {
  /** Ids of the Games played on this browser, latest first. */
  list(): string[];
  /** Puts a Game first, as its Match starts. */
  add(gameId: string): void;
}

/** The Games played last, kept in storage; blocked storage keeps them until the page closes. */
export function createRecentGames(storage?: Pick<Storage, 'getItem' | 'setItem'>): RecentGames {
  const read = (): string[] => {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(RECENT_KEY) ?? '[]');
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  };
  let ids = read();
  return {
    list: () => ids,
    add(gameId) {
      if (ids[0] === gameId) return;
      ids = [gameId, ...ids.filter((id) => id !== gameId)].slice(0, KEPT);
      try {
        storage?.setItem(RECENT_KEY, JSON.stringify(ids));
      } catch {
        // Storage can be blocked; the list then lasts until the page closes.
      }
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

/** The page's one list of Games played last. */
export const recentGames = createRecentGames(pageStorage());
