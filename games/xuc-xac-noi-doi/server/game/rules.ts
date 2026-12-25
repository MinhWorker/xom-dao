/** The rules both sides share: which claims may follow which, and what the dice add up to. */
import type { Claim, State, View } from './model.js';

type Table = Pick<State | View, 'wild' | 'bids'> & { counts: readonly number[] };

/** The faces that can be claimed: ones stand for any face when they are wild, so not they. */
export const facesOf = (wild: boolean) => (wild ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]);

/** Whether a die showing `die` counts for a claim on `face`. */
export const counts = (die: number, face: number, wild: boolean) =>
  die === face || (wild && die === 1);

export const matching = (dice: readonly number[], face: number, wild: boolean) =>
  dice.filter((d) => counts(d, face, wild)).length;

/** More dice, or as many of a higher face. */
export const beats = (claim: Claim, last: Claim) =>
  claim.count > last.count || (claim.count === last.count && claim.face > last.face);

export const diceLeft = (table: Pick<Table, 'counts'>) =>
  table.counts.reduce((sum, n) => sum + n, 0);

/** The fewest dice of `face` that can be claimed now; more than there are when none can. */
export function leastCount(table: Table, face: number) {
  const last = table.bids.at(-1);
  if (!last) return 1;
  return face > last.face ? last.count : last.count + 1;
}

/** Why a claim can't be made (Vietnamese), or `null`. */
export function claimProblem(table: Table, claim: Claim): string | null {
  if (!facesOf(table.wild).includes(claim.face)) return 'Không đoán được mặt này';
  if (claim.count > diceLeft(table)) return 'Cả bàn không đủ xúc xắc';
  const last = table.bids.at(-1);
  if (last && !beats(claim, last)) return 'Phải đoán cao hơn người trước';
  return null;
}

/** The next seat after `seat` that still has dice. */
export function nextSeat(counts: readonly number[], seat: number) {
  for (let i = 1; i <= counts.length; i++) {
    const next = (seat + i) % counts.length;
    if (counts[next]) return next;
  }
  return seat;
}
