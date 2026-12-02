/** The computer's choice of horse: finish, kick, leave the stable, run, and keep out of reach. */
import { GATE, legalMoves, type Move, STABLE, type State, square } from './model.js';

/** How many opponent horses could land exactly on `seat`'s track position with one roll. */
function threats(state: Pick<State, 'horses' | 'colors'>, seat: number, position: number) {
  if (position < 0 || position > GATE) return 0;
  const at = square(state.colors[seat] ?? 0, position);
  let n = 0;
  for (const [s, team] of state.horses.entries()) {
    if (s === seat) continue;
    for (const p of team) {
      if (p < 0 || p > GATE) continue;
      const gap = (at - square(state.colors[s] ?? 0, p) + 52) % 52;
      if (gap >= 1 && gap <= 6 && p + gap <= GATE) n++;
    }
  }
  return n;
}

function score(state: Pick<State, 'horses' | 'colors'>, seat: number, move: Move) {
  let s = 0;
  if (move.finish) s += 1000;
  if (move.kick) {
    const victim = state.horses[move.kick.seat]?.[move.kick.horse] ?? 0;
    s += 400 + victim * 4;
  }
  if (move.from === STABLE) s += 250;
  if (move.to > GATE) s += 300;
  if (move.to === GATE) s += 200;
  s -= threats(state, seat, move.to) * 120;
  s += threats(state, seat, move.from) * 90;
  return s + move.to;
}

/** The best move for `seat` with `dice`, or undefined when there is none. */
export function chooseMove(state: Pick<State, 'horses' | 'colors'>, seat: number, dice: number) {
  let best: Move | undefined;
  let bestScore = -Infinity;
  for (const move of legalMoves(state, seat, dice)) {
    const s = score(state, seat, move);
    if (s > bestScore) {
      best = move;
      bestScore = s;
    }
  }
  return best;
}
