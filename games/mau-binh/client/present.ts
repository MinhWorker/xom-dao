/** What the round's result means for whoever looks at it, as plain data for the screen. */
import {
  type Card,
  FLUSH,
  handName,
  handOf,
  rankOf,
  STRAIGHT,
  STRAIGHT_FLUSH,
} from '../server/game/cards.js';
import type { RoundResult, View } from '../server/game/model.js';
import { chiPoints, sideOf } from '../server/game/scoring.js';

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Hands that take all five cards, whatever pairs are among them. */
const WHOLE = [STRAIGHT, FLUSH, STRAIGHT_FLUSH];

/** The cards of a row that make up what it is: both of a pair, all of a straight, none of a mậu
 * thầu. */
export function makers(cards: readonly Card[]): Card[] {
  const { category } = handOf(cards);
  if (WHOLE.includes(category)) return [...cards];
  return cards.filter((c) => cards.some((d) => d !== c && rankOf(d) === rankOf(c)));
}

/** What a row is worth more than the 1 point of any chi, or 0. */
export const extra = (row: number, cards: readonly Card[]) => {
  const points = chiPoints(row, cards);
  return points > 1 ? points : 0;
};

/** One chi of the reveal for one seat: what it is, and how the viewer did against it. */
export interface ChiTag {
  seat: number;
  name: string;
  /** Points for the viewer against this seat (their own row: against everyone together); `null`
   * when this chi was not weighed: a spectator, a binh lủng, a tới trắng. */
  points: number | null;
}

export function chiTags(result: RoundResult, chi: number, viewer: number): ChiTag[] {
  let mine: number | null = null;
  const tags = result.rows.map((rows, seat): ChiTag => {
    const duel = result.duels.find(
      (d) => (d.a === seat && d.b === viewer) || (d.b === seat && d.a === viewer),
    );
    const points = duel?.kind === 'chi' ? (sideOf(duel, viewer).chi[chi] ?? 0) : null;
    if (points !== null) mine = (mine ?? 0) + points;
    return { seat, name: handName(rows[chi] as Card[]), points };
  });
  const own = tags[viewer];
  if (own) own.points = mine;
  return tags;
}

/** The seats whose chi is the strongest at the table (ties all count); binh lủng never is. */
export function strongest(result: RoundResult, chi: number): number[] {
  const power = result.rows.map((rows, s) =>
    result.fouls[s] && !result.specials[s] ? -1 : handOf(rows[chi] as Card[]).strength,
  );
  const best = Math.max(...power);
  return power.flatMap((p, s) => (p === best && p >= 0 ? [s] : []));
}

/** What the viewer has made or lost against a seat once `chi` chi are open (`null`: nothing to
 * tell yet). The bonus of a sập 3 chi, a binh lủng and a tới trắng count only at the end. */
export function versus(
  result: RoundResult,
  seat: number,
  viewer: number,
  open: number,
  counted: boolean,
): number | null {
  const duel = result.duels.find(
    (d) => (d.a === seat && d.b === viewer) || (d.b === seat && d.a === viewer),
  );
  if (!duel) return null;
  const side = sideOf(duel, viewer);
  if (counted) return side.points;
  if (duel.kind !== 'chi' || open < 1) return null;
  return side.chi.slice(0, open).reduce((sum, p) => sum + p, 0);
}

/** Who lost all three chi to someone: to the viewer, or the viewer themselves; to anyone, for a
 * spectator. */
export function scooped(result: RoundResult, viewer: number): number[] {
  const losers = result.duels.flatMap((d) => {
    if (!d.scoop || (viewer >= 0 && d.a !== viewer && d.b !== viewer)) return [];
    return [d.scoop > 0 ? d.b : d.a];
  });
  return [...new Set(losers)];
}

export const placeOf = (v: View, seat: number) =>
  1 + v.points.filter((p) => p > (v.points[seat] ?? 0)).length;
