/** How long the client plays each part of a move (ms). The computer waits for it before it thinks. */
import type { Step } from './rules.js';

export const PACE = { lift: 260, drop: 190, fastest: 95, take: 620, deal: 520, rest: 240 };

/** The time from the nth stone of a move to the next: long sowings speed up. */
export const dropTime = (n: number) => Math.max(PACE.fastest, PACE.drop - n * 5);

/** How long a whole move plays. */
export function playTime(steps: readonly Step[], dealt: boolean) {
  let ms = PACE.rest + (dealt ? PACE.deal : 0);
  let dropped = 0;
  for (const { kind } of steps) ms += kind === 'drop' ? dropTime(dropped++) : PACE[kind];
  return ms;
}
