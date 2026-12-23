/** What a winning hand is worth: its phán, and what each player pays. */
import { isSevenPairs, isThirteen, type Reading, readings } from './hand.js';
import type { Meld } from './model.js';
import {
  countKinds,
  DRAGONS,
  EAST,
  flowerWind,
  isEdge,
  isHonor,
  type Kind,
  kindOf,
  RED,
  suitOf,
  type Tile,
  WINDS,
} from './tiles.js';

/** A hand never counts for more than this many phán ("mãn"). */
export const LIMIT = 10;
/** What one phán more brings, from 0 to `LIMIT`. */
export const UNITS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128];

export interface Fan {
  name: string;
  fan: number;
}

export interface Win {
  /** The concealed tiles with the winning one. */
  hand: readonly Tile[];
  melds: readonly Meld[];
  flowers: readonly Tile[];
  tile: Tile;
  selfDraw: boolean;
  /** 0 Đông … 3 Bắc. */
  seatWind: number;
  roundWind: number;
  /** The last tile of the wall, or the discard after it. */
  last?: boolean;
  /** Drawn to replace a cống. */
  afterKong?: boolean;
  /** Taken from someone adding to their phỗng. */
  robbed?: boolean;
  /** Won with the deal, before anyone had played. */
  first?: 'heaven' | 'earth' | null;
}

const fan = (name: string, n: number): Fan => ({ name, fan: n });

/** Whole-hand patterns worth the limit by themselves. */
function limitHand(w: Win, counts: number[], all: number[], reading: Reading | null): string {
  if (w.first === 'heaven') return 'Thiên ù';
  if (w.first === 'earth') return 'Địa ù';
  if (!w.melds.length && isThirteen(counts)) return 'Thập tam yêu';
  if (all.every((n, k) => !n || isHonor(k))) return 'Tự nhất sắc';
  if (!reading) return '';
  const sets = [
    ...reading.sets.map((s) => ({ ...s, kong: false, hidden: true })),
    ...w.melds.map((m) => ({
      run: m.type === 'chow',
      kind: Math.min(...m.tiles.map(kindOf)),
      kong: m.type === 'kong',
      hidden: m.hidden,
    })),
  ];
  const has = (k: Kind) => sets.some((s) => !s.run && s.kind === k);
  if ([0, 1, 2, 3].every((i) => has(EAST + i))) return 'Đại tứ hỷ';
  if (sets.every((s) => s.kong)) return 'Tứ cống';
  if (all.every((n, k) => !n || (isEdge(k) && !isHonor(k)))) return 'Thanh yêu cửu';
  const waitedPair = reading.pair === kindOf(w.tile);
  if (sets.every((s) => !s.run && s.hidden) && (w.selfDraw || waitedPair)) return 'Tứ ám khắc';
  if (!w.melds.length) {
    const suit = suitOf(kindOf(w.tile));
    const nine = counts.slice(suit * 9, suit * 9 + 9);
    if (suit < 3 && nine.every((n, i) => n >= (i % 8 ? 1 : 3))) return 'Cửu liên bảo đăng';
  }
  return '';
}

/** The patterns of one reading (null: seven pairs). */
function patterns(w: Win, all: number[], reading: Reading | null): Fan[] {
  const out: Fan[] = [];
  const suits = new Set(all.flatMap((n, k) => (n && !isHonor(k) ? [suitOf(k)] : [])));
  const honors = all.some((n, k) => n && isHonor(k));
  if (suits.size === 1) out.push(honors ? fan('Hỗn nhất sắc', 3) : fan('Thanh nhất sắc', 7));
  if (!reading) return [fan('Bảy đôi', 4), ...out];
  const sets = [
    ...reading.sets,
    ...w.melds.map((m) => ({ run: m.type === 'chow', kind: Math.min(...m.tiles.map(kindOf)) })),
  ];
  const has = (k: Kind) => sets.some((s) => !s.run && s.kind === k);
  if (sets.every((s) => s.run)) out.push(fan('Bình hồ', 1));
  if (sets.every((s) => !s.run)) {
    out.push(fan('Đối đối hồ', 3));
    if (all.every((n, k) => !n || isEdge(k))) out.push(fan('Hỗn yêu cửu', 1));
  }
  const dragons = [0, 1, 2].filter((i) => has(RED + i));
  if (dragons.length === 3) out.push(fan('Đại tam nguyên', 5));
  else if (dragons.length === 2 && reading.pair >= RED) out.push(fan('Tiểu tam nguyên', 3));
  const winds = [0, 1, 2, 3].filter((i) => has(EAST + i));
  if (winds.length === 3 && reading.pair >= EAST && reading.pair < RED)
    out.push(fan('Tiểu tứ hỷ', 6));
  for (const i of dragons) out.push(fan(`Phỗng ${DRAGONS[i]}`, 1));
  if (has(EAST + w.roundWind)) out.push(fan(`Gió vòng ${WINDS[w.roundWind]}`, 1));
  if (has(EAST + w.seatWind)) out.push(fan(`Gió ghế ${WINDS[w.seatWind]}`, 1));
  return out;
}

/** The phán that come with flowers. */
export function flowerFans(flowers: readonly Tile[], seatWind: number): Fan[] {
  if (!flowers.length) return [fan('Không hoa', 1)];
  const out: Fan[] = [];
  const own = flowers.filter((t) => flowerWind(t) === seatWind).length;
  if (own) out.push(fan('Hoa đúng ghế', own));
  for (const [from, name] of [
    [34, 'Đủ bốn mùa'],
    [38, 'Đủ bốn hoa'],
  ] as const)
    if (flowers.filter((t) => kindOf(t) >= from && kindOf(t) < from + 4).length === 4)
      out.push(fan(name, 2));
  return out;
}

export const totalOf = (fans: readonly Fan[]) =>
  Math.min(
    LIMIT,
    fans.reduce((sum, f) => sum + f.fan, 0),
  );

/** The best a winning hand counts for; `null` if it is not a winning hand. */
export function scoreHand(w: Win): { fans: Fan[]; total: number } | null {
  const counts = countKinds(w.hand);
  const all = countKinds([...w.hand, ...w.melds.flatMap((m) => m.tiles)]);
  const ways: (Reading | null)[] = readings(counts);
  if (!w.melds.length && (isSevenPairs(counts) || isThirteen(counts))) ways.push(null);
  if (!ways.length) return null;
  const extra: Fan[] = [];
  if (w.selfDraw) extra.push(fan('Tự bốc', 1));
  if (w.melds.every((m) => m.hidden)) extra.push(fan('Kín bài', 1));
  if (w.afterKong) extra.push(fan('Ù sau cống', 1));
  if (w.robbed) extra.push(fan('Cướp cống', 1));
  if (w.last) extra.push(fan('Quân cuối', 1));
  extra.push(...flowerFans(w.flowers, w.seatWind));
  let best: { fans: Fan[]; total: number } | null = null;
  let most = -1;
  for (const way of ways) {
    const limit = limitHand(w, counts, all, way);
    const fans = limit ? [fan(limit, LIMIT)] : [...patterns(w, all, way), ...extra];
    const raw = limit ? 1000 : fans.reduce((sum, f) => sum + f.fan, 0);
    if (raw > most) {
      most = raw;
      best = { fans, total: totalOf(fans) };
    }
  }
  return best;
}

/** What each seat wins or loses: whoever gave the tile pays twice, on a self-draw everyone does. */
export function payments(total: number, winner: number, from: number | null, seats: number) {
  const unit = UNITS[Math.min(LIMIT, total)] as number;
  const points = Array.from({ length: seats }, (_, s) =>
    s === winner ? 0 : -unit * (from === null || from === s ? 2 : 1),
  );
  points[winner] = -points.reduce((a, b) => a + b, 0);
  return points;
}
