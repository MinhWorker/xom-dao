/**
 * The computer player. It weighs every claim by how likely it is on what it knows (its own dice,
 * and that those who claimed a face tend to hold some of it), how likely the others are to call it,
 * and now and then plays as if it held other dice. It never looks at anyone else's dice.
 */
import type { Rng } from '@xomdao/sdk';
import type { Claim, State } from './model.js';
import { claimProblem, diceLeft, facesOf, leastCount, matching } from './rules.js';

/** What the computer may know: the public table and its own dice. */
export interface Seen extends Pick<State, 'wild' | 'bids'> {
  seat: number;
  own: readonly number[];
  counts: readonly number[];
}

/** The chance that at least `need` of independent dice show it, die `i` with chance `chances[i]`. */
export function atLeast(need: number, chances: readonly number[]) {
  if (need <= 0) return 1;
  let row = [1];
  for (const p of chances) {
    const next = Array(row.length + 1).fill(0) as number[];
    for (const [n, q] of row.entries()) {
      next[n] = (next[n] as number) + q * (1 - p);
      next[n + 1] = (next[n + 1] as number) + q * p;
    }
    row = next;
  }
  return row.slice(need).reduce((sum, q) => sum + q, 0);
}

/** How likely a claim is for someone at `seat` who holds `own`. */
export function likely({ wild, bids, counts, seat, own }: Seen, claim: Claim) {
  const base = wild ? 1 / 3 : 1 / 6;
  const chances = counts.flatMap((n, s) => {
    if (s === seat) return [];
    const backed = bids.some((b) => b.seat === s && b.face === claim.face);
    return Array(n).fill(backed ? base + 0.16 : base) as number[];
  });
  return atLeast(claim.count - matching(own, claim.face, wild), chances);
}

/** What the computer does on its turn: a claim, or `null` to call the last one a lie. */
export function decide(seen: Seen, rng: Rng): Claim | null {
  const last = seen.bids.at(-1);
  const total = diceLeft(seen);
  const bluff = rng() < 0.16;
  const own = bluff ? seen.own.map(() => 1 + Math.floor(rng() * 6)) : seen.own;
  const share = seen.wild ? 1 / 3 : 1 / 6;
  let best: Claim | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const face of facesOf(seen.wild)) {
    const from = leastCount(seen, face);
    for (let count = from; count <= Math.min(total, from + 2); count++) {
      const claim = { count, face };
      if (claimProblem(seen, claim)) continue;
      // Someone without its dice believes the claim this much, and calls it otherwise.
      const believed = likely({ ...seen, own: [], seat: -1 }, claim);
      const called = Math.min(1, Math.max(0.04, 1.15 - believed * 1.5));
      const wrong = 1 - likely({ ...seen, own }, claim);
      // A low opening gives the turn away for nothing: claim near what the table should hold.
      const shy = Math.max(0, total * share - count) * 0.05;
      const risk = called * wrong + shy + rng() * 0.07;
      if (risk < least) [best, least] = [claim, risk];
    }
  }
  if (!last || !best) return last ? null : best;
  // Calling loses a die when the claim holds.
  const callRisk = likely(seen, last) + (rng() - 0.5) * 0.12;
  return callRisk < least ? null : best;
}
