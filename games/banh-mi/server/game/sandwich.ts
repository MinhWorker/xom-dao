/** What a sandwich is worth. A sandwich is a bit mask over `FILL_IDS`. */
import { COMBOS, FILL_IDS, FILLINGS, type FillId, PLACES, TAGS, type Tag } from './content.js';
import { TASTE } from './tuning.js';

export const bit = (id: FillId) => 1 << FILL_IDS.indexOf(id);
export const maskOf = (ids: readonly FillId[]) => ids.reduce((mask, id) => mask | bit(id), 0);
export const has = (mask: number, id: FillId) => (mask & bit(id)) !== 0;
export const fillsOf = (mask: number) => FILL_IDS.filter((_, i) => mask & (1 << i));

export function size(mask: number) {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
}

export const COMBO_MASKS = COMBOS.map((c) => maskOf(c.needs));
export const TAG_MASKS = Object.fromEntries(
  TAGS.map((tag) => [
    tag,
    maskOf(FILL_IDS.filter((id) => (FILLINGS[id].tags as readonly Tag[]).includes(tag))),
  ]),
) as Record<Tag, number>;
export const CHAY_MASK = maskOf(FILL_IDS.filter((id) => 'chay' in FILLINGS[id]));

/** The recipes in a sandwich, by their place in `COMBOS`. */
export const combosIn = (mask: number) =>
  COMBO_MASKS.flatMap((need, i) => ((mask & need) === need ? [i] : []));

const GOODS = FILL_IDS.map((id) => FILLINGS[id].good);

/** What the fillings alone make of a plain bread. */
export function plain(mask: number) {
  let good = 1;
  for (let i = 0; i < GOODS.length; i++) if (mask & (1 << i)) good += GOODS[i] as number;
  return good;
}

/** How the people of a place take to a sandwich, against 1. */
export function taste(mask: number, place: number) {
  const at = PLACES[place];
  if (!at) return 1;
  let times = 1;
  for (const tag of at.loves)
    for (let n = size(mask & TAG_MASKS[tag]); n > 0; n--) times *= TASTE.love;
  for (const tag of at.hates)
    for (let n = size(mask & TAG_MASKS[tag]); n > 0; n--) times *= TASTE.hate;
  if ('chay' in at && mask & ~CHAY_MASK) times *= TASTE.meat;
  if ('mixed' in at) for (const tag of TAGS) if (mask & TAG_MASKS[tag]) times *= TASTE.mixed;
  return times;
}

/** How good a sandwich is at a place; `known`, if given, leaves out the recipes not found yet. */
export function good(mask: number, place: number, known?: readonly number[]) {
  let times = plain(mask) * taste(mask, place);
  for (let i = 0; i < COMBO_MASKS.length; i++) {
    const need = COMBO_MASKS[i] as number;
    if ((mask & need) === need && (!known || known.includes(i))) times *= COMBOS[i]?.times ?? 1;
  }
  return times;
}

/** The best sandwich for a place from the recipes found, near enough: a search that keeps the best few. */
export function bestFor(place: number, fills: number, slots: number, known: readonly number[]) {
  const parts = [
    ...known.map((i) => COMBO_MASKS[i] as number).filter((m) => (m & fills) === m),
    ...FILL_IDS.flatMap((_, i) => (fills & (1 << i) ? [1 << i] : [])),
  ];
  let beam = [0];
  let best = 0;
  let top = 0;
  for (let depth = 0; depth < slots; depth++) {
    const next = new Map<number, number>();
    for (const from of beam)
      for (const part of parts) {
        const mask = from | part;
        if (mask === from || next.has(mask) || size(mask) > slots) continue;
        next.set(mask, good(mask, place, known));
      }
    if (!next.size) break;
    const ranked = [...next].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 24);
    beam = ranked.map(([mask]) => mask);
    const [mask, worth] = ranked[0] as [number, number];
    if (worth > top) {
      top = worth;
      best = mask;
    }
  }
  return best;
}
