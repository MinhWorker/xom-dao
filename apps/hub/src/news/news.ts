/** What a card says over its title. */
export type NewsKind = 'Sự kiện' | 'Game mới' | 'Cập nhật';

export interface NewsPicture {
  /** Names in `images/` without `.webp`; more than one are shown side by side as slanted strips. */
  files: [string, ...string[]];
  alt: string;
}

export type NewsBlock =
  | { kind: 'text'; text: string }
  /** Short highlights, each led by a few words in bold. */
  | { kind: 'points'; items: { head: string; text: string }[] }
  /** Buttons that lead to other entries, by id; those not shown are left out. */
  | { kind: 'entries'; ids: string[] };

export interface NewsEntry {
  /** Kept in players' browsers to know what they have read: never reuse or rename one. */
  id: string;
  kind: NewsKind;
  title: string;
  /** `YYYY-MM-DD`. */
  date: string;
  /** The Game it is about: its picture on the card and its button. Without it in the build the entry is not shown. */
  gameId?: string;
  pictures: [NewsPicture, ...NewsPicture[]];
  body: NewsBlock[];
}

/** What this browser remembers of the news. */
export interface NewsMemory {
  /** Entries whose page was shown. */
  read: string[];
  /** Entries that were in the list when the panel was open, read or not. */
  met: string[];
  /** The local day on which the panel must not open by itself. */
  quietDay: string | null;
}

/** The entries to show, in the order they are written: those of no Game or of one this build has. */
export const shownEntries = (entries: readonly NewsEntry[], hasGame: (id: string) => boolean) =>
  entries.filter(({ gameId }) => gameId === undefined || hasGame(gameId));

export const isUnread = ({ id }: NewsEntry, { read }: NewsMemory) => !read.includes(id);

/** The entry the panel opens on: the first unread one, else the first. */
export const firstEntry = (entries: readonly NewsEntry[], memory: NewsMemory) =>
  entries.find((entry) => isUnread(entry, memory)) ?? entries[0];

/**
 * Whether the panel opens by itself today: always, unless the player asked for a quiet day and no entry
 * has come since that they never met.
 */
export const opensItself = (entries: readonly NewsEntry[], memory: NewsMemory, today: string) =>
  entries.length > 0 &&
  (memory.quietDay !== today || entries.some(({ id }) => !memory.met.includes(id)));

/** The player's local day as `YYYY-MM-DD`. */
export function localDay(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** `2026-12-24` as "24/12/2026". */
export const dateLabel = (date: string) => date.split('-').reverse().join('/');
