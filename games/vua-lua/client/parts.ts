/** Which parts of the screen a farm has come to need. Pure: worked out from the State alone. */
import type { State } from '../server/game/model.js';

export const PARTS = [
  'goal',
  'purse',
  'goods',
  'book',
  'orders',
  'fame',
  'sky',
  'tree',
  'village',
] as const;
export type Part = (typeof PARTS)[number];

export type Page = 'don' | 'ruong' | 'xuong' | 'cho' | 'cay' | 'nha';

/** Each part comes when it first matters, and stays: all it is read from only ever goes up. */
export function partsOf(state: State): Set<Part> {
  const { born, level, goal, known, serial, counts, works } = state;
  if (born > 1 || level > 2) return new Set(PARTS);
  const has = (name: string) => (counts[name] ?? 0) > 0;
  const trades = has('ban') || has('giao');
  const built = Object.keys(works).length > 0;
  const reaped = (counts.gat ?? 0) >= 20;
  const parts = new Set<Part>(['goal']);
  if (goal > 0 || known.length) parts.add('purse');
  if (known.length) parts.add('goods').add('book');
  if (serial > 0) parts.add('orders').add('fame');
  if (has('tuoi') || reaped || built || level > 1) parts.add('sky');
  if (goal > 3 || reaped || trades || has('nhanh') || built || level > 1) parts.add('tree');
  if (built || level > 1) parts.add('village');
  return parts;
}

/** The pages of the book there is something on. */
export function pagesOf(state: State): Page[] {
  const parts = partsOf(state);
  const late = state.born > 1 || state.level > 1;
  const pages: Page[] = [];
  if (parts.has('orders')) pages.push('don');
  if (parts.has('goods')) pages.push('ruong');
  if (late || Object.keys(state.works).length) pages.push('xuong');
  if (parts.has('goods')) pages.push('cho');
  if (parts.has('tree')) pages.push('cay');
  if (late) pages.push('nha');
  return pages;
}
