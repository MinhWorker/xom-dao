/** What the client says about a hand: whose winds, what the player waits for, hints. */
import { adviseDiscard } from '../server/game/bot.js';
import { shanten, waits } from '../server/game/hand.js';
import { type HandResult, seatWind, type View } from '../server/game/model.js';
import { countKinds, type Kind, kindOf, type Tile, WINDS } from '../server/game/tiles.js';

export const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));

/** "Gió Đông": the round's wind. */
export const roundWind = (v: View) => `Gió ${WINDS[v.wind]}`;
export const windOf = (v: View, seat: number) => seatWind(seat, v.dealer);

export interface Wait {
  kind: Kind;
  /** How many the player can't see yet. */
  left: number;
}

/** What the player's hand waits for, `without` a tile they may throw. */
export function waitsOf(v: View, seat: number, without: Tile | null = null): Wait[] {
  const rack = v.rack.filter((t) => t !== without);
  if (rack.length % 3 !== 1) return [];
  const open = v.melds[seat]?.length ?? 0;
  const seen = countKinds([
    ...v.rack,
    ...v.discards.flat(),
    ...v.melds.flat().flatMap((m) => m.tiles),
  ]);
  return waits(countKinds(rack), open).map((kind) => ({
    kind,
    left: Math.max(0, 4 - (seen[kind] ?? 0)),
  }));
}

/** The tile a beginner would do well to throw. */
export function hintOf(v: View, seat: number): Tile | null {
  if (v.phase !== 'turn' || v.turn !== seat || v.rack.length % 3 !== 2) return null;
  const open = v.melds[seat]?.length ?? 0;
  if (shanten(countKinds(v.rack), open) < 0) return null;
  return (
    adviseDiscard({
      seat,
      rack: v.rack,
      melds: v.melds,
      discards: v.discards,
      flowers: v.flowers[seat] ?? [],
      wall: v.wall,
      seatWind: windOf(v, seat),
      roundWind: v.wind,
      minFan: v.minFan,
    })?.tile ?? null
  );
}

/** The kinds the player may add up to a cống on their turn. */
export function kongsOf(v: View, seat: number): Kind[] {
  if (v.phase !== 'turn' || v.turn !== seat || !v.drew || !v.wall) return [];
  const counts = countKinds(v.rack);
  return counts.flatMap((n, k) =>
    n === 4 ||
    (n > 0 && v.melds[seat]?.some((m) => m.type === 'pong' && kindOf(m.tiles[0] as Tile) === k))
      ? [k]
      : [],
  );
}

/** What is called out between two views, and by whom. */
export function shouts(a: View, b: View): { seat: number; text: string }[] {
  const out: { seat: number; text: string }[] = [];
  for (const [seat, melds] of b.melds.entries())
    for (const [i, m] of melds.entries()) {
      const before = a.melds[seat]?.[i];
      if (before?.type === m.type || b.hand !== a.hand) continue;
      if (before && m.type === 'pong') continue;
      out.push({ seat, text: { chow: 'Ăn!', pong: 'Phỗng!', kong: 'Cống!' }[m.type] });
    }
  return out;
}

export function headline(r: HandResult, nameOf: (seat: number) => string) {
  if (r.winner < 0) return { title: 'Hòa ván', detail: 'Hết quân, chưa ai ù' };
  const how = r.from === null ? 'tự bốc' : `quân ${nameOf(r.from)} đánh`;
  return { title: `${nameOf(r.winner)} ù!`, detail: `${how} · ${r.total} phán` };
}

export const placeOf = (points: readonly number[], seat: number) =>
  1 + points.filter((p) => p > (points[seat] ?? 0)).length;
