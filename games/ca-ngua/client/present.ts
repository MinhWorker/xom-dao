/** What to show between two views of a Match, and what a tapped move will come to. */
import { applyMove, type Last, type Move, type View } from '../server/game/model.js';

/** `open`: the start of a Match; `play`: `after.last` is the one thing that has happened since;
 * `same`: nothing has; `jump`: more than one thing has, so only where it all stands is shown. */
export type Change = 'open' | 'play' | 'same' | 'jump';

/** What has changed since `before`, which is null when nothing of this Match has been shown. */
export function changeOf(before: View | null, after: View): Change {
  if (!before || before.players.join() !== after.players.join())
    return after.step === 0 ? 'open' : 'jump';
  if (after.step === before.step) return 'same';
  return after.last && after.step === before.step + 1 ? 'play' : 'jump';
}

/** Whether the server's `last` is the move that was already shown at the tap. */
export function foreseen(last: Last | null, seat: number, move: Move) {
  return (
    last?.kind === 'move' &&
    last.seat === seat &&
    last.horse === move.horse &&
    last.to === move.to &&
    last.kick?.seat === move.kick?.seat &&
    last.kick?.horse === move.kick?.horse
  );
}

/** Where the horses stand once `seat` has made `move`. */
export const horsesAfter = (view: View, seat: number, move: Move) =>
  applyMove(view.horses, seat, move);
