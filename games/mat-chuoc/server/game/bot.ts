/**
 * The computer's play, from what its seat can see: it throws the tile that leaves it nearest to
 * winning with the most tiles to get there, leans towards hands worth something, and plays safe
 * once someone else looks close and it isn't. `adviseDiscard` also gives the client its hint.
 */
import { shanten, useful } from './hand.js';
import type { Claim, Meld } from './model.js';
import { flowerFans } from './scoring.js';
import {
  countKinds,
  EAST,
  isEdge,
  isHonor,
  KINDS,
  type Kind,
  kindOf,
  RED,
  suitOf,
  type Tile,
} from './tiles.js';

/** What a seat knows. */
export interface Sight {
  seat: number;
  rack: readonly Tile[];
  melds: readonly (readonly Meld[])[];
  discards: readonly (readonly Tile[])[];
  flowers: readonly Tile[];
  wall: number;
  seatWind: number;
  roundWind: number;
  minFan: number;
}

export interface Advice {
  tile: Tile;
  /** The hand's distance after the discard, and how many unseen tiles bring it closer. */
  away: number;
  outs: number;
}

/** How many of each kind this seat has not seen yet. */
export function unseen(s: Pick<Sight, 'rack' | 'melds' | 'discards'>): number[] {
  const seen = countKinds([
    ...s.rack,
    ...s.discards.flat(),
    ...s.melds.flat().flatMap((m) => m.tiles),
  ]);
  return seen.map((n) => Math.max(0, 4 - n));
}

const worth = (kind: Kind, s: Sight) =>
  kind >= RED
    ? 1
    : kind >= EAST
      ? Number(kind === EAST + s.seatWind) + Number(kind === EAST + s.roundWind)
      : 0;

/** The suit a hand could be all of, with honors (−1: none). */
function flushSuit(s: Sight, counts: readonly number[]) {
  const mine = (s.melds[s.seat] ?? []).flatMap((m) => m.tiles.map(kindOf));
  const by = [0, 0, 0];
  let honors = 0;
  for (const [k, n] of counts.entries())
    if (isHonor(k)) honors += n;
    else (by[suitOf(k)] as number) += n;
  for (const k of mine)
    if (isHonor(k)) honors++;
    else (by[suitOf(k)] as number)++;
  const suit = by.indexOf(Math.max(...by));
  const others = by.reduce((a, b) => a + b, 0) - (by[suit] as number);
  const open = mine.every((k) => isHonor(k) || suitOf(k) === suit);
  return open && others <= 3 && (by[suit] as number) + honors >= 10 ? suit : -1;
}

/** Roughly how many phán the hand is on its way to, if it never counts on a self-draw. */
function promise(s: Sight, counts: readonly number[], melds: readonly Meld[]) {
  let fans = flowerFans(s.flowers, s.seatWind).reduce((sum, f) => sum + f.fan, 0);
  if (flushSuit({ ...s, melds: s.melds.map((m, i) => (i === s.seat ? melds : m)) }, counts) >= 0)
    fans += 3;
  for (let k = EAST; k < KINDS; k++) if ((counts[k] ?? 0) >= 3) fans += worth(k, s);
  for (const m of melds) if (m.type !== 'chow') fans += worth(kindOf(m.tiles[0] as Tile), s);
  const pairs = counts.filter((n) => n >= 2).length;
  if (melds.length && melds.every((m) => m.type !== 'chow') && pairs + melds.length >= 5) fans += 3;
  if (melds.every((m) => m.hidden)) fans += 1;
  return fans;
}

/** How dangerous throwing a kind looks: 0 safe … 1. */
function danger(kind: Kind, s: Sight, left: readonly number[]) {
  if ((left[kind] ?? 0) === 0) return isHonor(kind) ? 0 : 0.25;
  const thrown = s.discards.some(
    (d, seat) => seat !== s.seat && d.slice(-6).some((t) => kindOf(t) === kind),
  );
  const base = isHonor(kind) ? 0.55 : isEdge(kind) ? 0.6 : 0.9;
  return thrown ? base * 0.35 : base;
}

/** How close the others look. */
function threat(s: Sight) {
  const open = Math.max(...s.melds.map((m, i) => (i === s.seat ? 0 : m.length)));
  return (open >= 3 ? 1 : open === 2 ? 0.45 : 0.1) + (s.wall < 30 ? 0.35 : 0);
}

/** Every discard worth considering, best first. */
export function rankDiscards(s: Sight): Advice[] {
  const counts = countKinds(s.rack);
  const open = s.melds[s.seat]?.length ?? 0;
  const left = unseen(s);
  const flush = flushSuit(s, counts);
  const alarm = threat(s);
  const kinds = [...new Set(s.rack.map(kindOf))];
  const after = kinds.map((kind) => {
    (counts[kind] as number)--;
    const away = shanten(counts, open);
    (counts[kind] as number)++;
    return { kind, away };
  });
  const near = Math.min(...after.map((a) => a.away));
  const scored = after.map(({ kind, away }) => {
    let outs = 0;
    if (away <= near + (flush >= 0 ? 1 : 0)) {
      (counts[kind] as number)--;
      for (const k of useful(counts, open, away)) outs += left[k] as number;
      (counts[kind] as number)++;
    }
    let score = -100 * away + outs * (away <= 1 ? 1.6 : 1);
    const n = counts[kind] as number;
    if (flush >= 0) score += isHonor(kind) || suitOf(kind) === flush ? -14 : 100;
    if (isHonor(kind)) {
      const alive = left[kind] as number;
      if (n === 1) score += alive === 0 ? 6 : 3 - worth(kind, s) * Math.min(2, alive);
      else score -= worth(kind, s) * (n === 2 && alive ? 9 : 4);
    } else if (n === 1 && isEdge(kind)) score += 1;
    // Far from winning late on, safety is worth more than speed.
    const care = alarm * (away <= 0 ? 4 : away === 1 ? 14 : 70);
    score -= danger(kind, s, left) * care;
    const tile = s.rack.findLast((t) => kindOf(t) === kind) as Tile;
    return { tile, away, outs, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .map(({ tile, away, outs }) => ({ tile, away, outs }));
}

/** The hint: only what is quickest, whatever the others may be up to. */
export function adviseDiscard(s: Sight): Advice | null {
  const list = rankDiscards({
    ...s,
    melds: s.melds.map((m, i) => (i === s.seat ? m : [])),
    wall: 99,
  });
  return list[0] ?? null;
}

const without = (counts: number[], kinds: readonly Kind[]) => {
  const c = [...counts];
  for (const k of kinds) (c[k] as number)--;
  return c;
};

/** Which claim to make on a discard (null: pass). `options` are the ones allowed. */
export function chooseClaim(s: Sight, tile: Tile, options: readonly Claim[]): Claim | null {
  const win = options.find((o) => o.type === 'win');
  if (win) return win;
  const counts = countKinds(s.rack);
  const kind = kindOf(tile);
  const melds = s.melds[s.seat] ?? [];
  const now = shanten(counts, melds.length);
  if (threat(s) > 0.9 && now >= 3) return null;
  let best: Claim | null = null;
  let most = 0;
  for (const option of options) {
    if (option.type === 'win') continue;
    const used =
      option.type === 'chow'
        ? option.tiles.map(kindOf)
        : Array<Kind>(option.type === 'kong' ? 3 : 2).fill(kind);
    const rest = without(counts, used);
    const meld: Meld = {
      type: option.type,
      tiles: option.type === 'chow' ? [tile, ...option.tiles].sort((a, b) => a - b) : [tile],
      from: 0,
      taken: tile,
      hidden: false,
    };
    const next = [...melds, meld];
    // After a chow or phỗng a tile is thrown, which costs nothing here: 3n + 2 tiles.
    const away = shanten(rest, next.length);
    const gain = now - away;
    const fans = promise(s, rest, next);
    if (option.type === 'kong') {
      if (gain >= 0 && threat(s) < 0.9) return option;
      continue;
    }
    if (gain <= 0) continue;
    if (fans < s.minFan) continue;
    let value = gain * 2 + fans * 0.8 + (option.type === 'pong' ? 1 : 0);
    if (melds.length) value += 1;
    if (away === 0) value += 2;
    // A closed hand still far off keeps its options (and its phán) a little longer.
    if (!melds.length && now >= 3 && !worth(kind, s)) value -= 2;
    if (value > most && value >= 2) {
      most = value;
      best = option;
    }
  }
  return best;
}

/** Whether to declare a cống of `kind` on one's own turn. */
export function wantsKong(s: Sight, kind: Kind): boolean {
  const counts = countKinds(s.rack);
  const open = s.melds[s.seat]?.length ?? 0;
  const added = (counts[kind] ?? 0) === 1;
  let before = 9;
  for (const t of new Set(s.rack.map(kindOf)))
    before = Math.min(before, shanten(without(counts, [t]), open));
  const rest = without(counts, Array<Kind>(added ? 1 : 4).fill(kind));
  return shanten(rest, open + (added ? 0 : 1)) <= before;
}
