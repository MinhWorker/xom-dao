/** What the client works out from the views before showing it, with no DOM. */
import type { Claim, View } from '../server/game/model.js';
import { counts, diceLeft, facesOf, leastCount, matching } from '../server/game/rules.js';

export interface DieRef {
  seat: number;
  index: number;
}

/** The dice that count for a claim, in the order they are counted: round the table from `first`. */
export function countOrder(
  dice: readonly (readonly number[] | null)[],
  face: number,
  wild: boolean,
  first: number,
): DieRef[] {
  return dice.flatMap((_, i) => {
    const seat = (first + i) % dice.length;
    return (dice[seat] ?? []).flatMap((d, index) =>
      counts(d, face, wild) ? [{ seat, index }] : [],
    );
  });
}

/** Which die a loser gives up: the last one that wasn't counted, or the last. */
export function lostDie(dice: readonly number[], face: number, wild: boolean) {
  const idle = dice.findLastIndex((d) => !counts(d, face, wild));
  return idle < 0 ? dice.length - 1 : idle;
}

/** The claim a round's picker opens on: the face the viewer holds most of, and how many. */
export function opening(own: readonly number[], wild: boolean): Claim {
  const held = (face: number) => own.filter((d) => d === face).length;
  const face = facesOf(wild).reduce((a, b) => (held(b) >= held(a) ? b : a));
  return { face, count: Math.max(1, matching(own, face, wild)) };
}

type Table = Pick<View, 'wild' | 'bids' | 'counts'>;

/** Whether any claim on `face` is left to make. */
export const open = (table: Table, face: number) => leastCount(table, face) <= diceLeft(table);

/** The player's pick, moved to the nearest claim that may be made (`null`: only a call is left). */
export function settle(table: Table, pick: Claim): Claim | null {
  const face = open(table, pick.face)
    ? pick.face
    : facesOf(table.wild).findLast((f) => open(table, f));
  if (!face) return null;
  const least = leastCount(table, face);
  return { face, count: Math.min(diceLeft(table), Math.max(least, pick.count)) };
}

/** Everyone's name, numbered where several share one (the computers do). */
export const distinct = (names: readonly string[]) =>
  names.map((name, i) =>
    names.filter((n) => n === name).length > 1
      ? `${name} ${names.slice(0, i + 1).filter((n) => n === name).length}`
      : name,
  );
