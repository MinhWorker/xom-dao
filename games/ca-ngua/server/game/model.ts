/** The game's data and rules of movement, shared by the referee, the computer and the client. */
import type { ManifestOptions } from '@xomdao/sdk';
import type manifest from '../../manifest.js';

export type Options = ManifestOptions<typeof manifest>;

/** Squares on the shared track; each colour starts 13 squares after the one before it. */
export const TRACK = 52;
/** The colour's own squares after the track: home squares 1–6 are positions 52–57. */
export const HOME = 6;
export const HORSES = 4;
/** In the stable, waiting for a 1 or a 6. */
export const STABLE = -1;
/** The last track square of a colour: a horse must stop here before entering home. */
export const GATE = TRACK - 1;
/** Highest position: home square 6. */
export const TOP = GATE + HOME;

/** Time to roll or to choose a horse before the computer does it for the player. */
export const TURN_MS = 30_000;

/** How long each thing takes to show (ms), kept by the client and waited for by the computer. */
export const PACE = {
  /** The horses are set out. */
  open: 1700,
  /** A throw at its longest, with the lift before it, and the heads shaken when nothing can go. */
  roll: 1350,
  stuck: 620,
  /** One square, and coming to a stand. */
  step: 185,
  stand: 140,
  /** A leap out of the stable, a kick until the kicked horse is home, and a horse finishing. */
  leave: 620,
  kick: 1350,
  finish: 950,
} as const;

/** How long a move takes to show. */
export function moveMs(move: Move) {
  const steps = move.from === STABLE ? 0 : move.path.length - (move.kick ? 1 : 0);
  return (
    (move.from === STABLE ? PACE.leave : 0) +
    steps * PACE.step +
    (move.kick ? PACE.kick : PACE.stand) +
    (move.finish ? PACE.finish : 0)
  );
}

/** A horse's square on the shared track (0–51), or -1 when it is not on the track. */
export function square(color: number, position: number) {
  if (position < 0 || position >= TRACK) return -1;
  return (color * 13 + position) % TRACK;
}

/** Which home square (1–6) a position is, 0 when it is not in the home column. */
export const homeSquare = (position: number) => (position > GATE ? position - GATE : 0);

/**
 * How many of a team's horses have finished: the first must reach home square 6, the next 5,
 * then 4 and 3, so the finished ones are those stacked down from 6 with no gap.
 */
export function finishedCount(team: readonly number[]) {
  let n = 0;
  while (n < HORSES && team.includes(TOP - n)) n++;
  return n;
}

/** The home square the team's next horse must reach. */
export const targetOf = (team: readonly number[]) => HOME - finishedCount(team);

export interface Move {
  horse: number;
  from: number;
  to: number;
  /** Every position passed through, the last being `to`. */
  path: number[];
  /** The opponent horse sent back to its stable. */
  kick: { seat: number; horse: number } | null;
  /** The horse reaches the home square its team needs: it is done. */
  finish: boolean;
}

/** What the clients animate: the last thing that happened. */
export type Last =
  | { kind: 'roll'; seat: number; value: number; stuck: boolean }
  | ({ kind: 'move'; seat: number } & Move);

/** One Match of Cá Ngựa. */
export interface State {
  /** Each seat's player, in seat order. */
  players: string[];
  /** Colour of each seat (0 red, 1 blue, 2 yellow, 3 green); two players sit opposite. */
  colors: number[];
  /** Each seat's four horse positions: -1 stable, 0–51 track (from its own start), 52–57 home. */
  horses: number[][];
  turn: number;
  phase: 'roll' | 'move' | 'over';
  /** The die waiting to be used, during `move`. */
  dice: number | null;
  last: Last | null;
  /** Counts every roll and move, so the clients can tell one push from the next. */
  step: number;
  /** Seats in the order they finished. */
  rankings: number[];
  /** The seat that came first, once the Match is over. */
  winner: number | null;
  /** Length of the turn clock started with this state, in ms. */
  clock: number;
}

export type View = State;

/** Who (seat and horse) stands on a track square, or in `seat`'s own home square. */
function occupant(
  horses: readonly number[][],
  colors: readonly number[],
  seat: number,
  position: number,
) {
  if (position > GATE) {
    const h = horses[seat]?.indexOf(position) ?? -1;
    return h >= 0 ? { seat, horse: h } : null;
  }
  const at = square(colors[seat] ?? 0, position);
  for (const [s, team] of horses.entries()) {
    for (const [h, p] of team.entries()) {
      if (p >= 0 && p <= GATE && square(colors[s] ?? 0, p) === at) return { seat: s, horse: h };
    }
  }
  return null;
}

/**
 * Every move `seat` may make with `dice`. A 1 or 6 takes a horse out of the stable; on the track
 * no horse may be passed and only an opponent at the destination is kicked; a horse enters home
 * only from its gate, and inside home it climbs one square by rolling that square's number.
 */
export function legalMoves(
  state: Pick<State, 'horses' | 'colors'>,
  seat: number,
  dice: number,
): Move[] {
  const team = state.horses[seat] ?? [];
  const target = targetOf(team);
  const moves: Move[] = [];
  for (const [horse, from] of team.entries()) {
    if (from > GATE && from >= TOP - finishedCount(team) + 1) continue;
    let to: number;
    if (from === STABLE) {
      if (dice !== 1 && dice !== 6) continue;
      to = 0;
    } else if (from === GATE) {
      if (dice > target) continue;
      to = GATE + dice;
    } else if (from > GATE) {
      if (dice !== homeSquare(from) + 1 || dice > target) continue;
      to = from + 1;
    } else {
      to = from + dice;
      if (to > GATE) continue;
    }
    const path = from === STABLE ? [0] : Array.from({ length: to - from }, (_, i) => from + i + 1);
    const others = state.horses.map((t, s) =>
      s === seat ? t.map((p, h) => (h === horse ? STABLE : p)) : t,
    );
    if (path.slice(0, -1).some((p) => occupant(others, state.colors, seat, p))) continue;
    const hit = occupant(others, state.colors, seat, to);
    if (hit && (hit.seat === seat || to > GATE)) continue;
    moves.push({ horse, from, to, path, kick: hit, finish: to === GATE + target });
  }
  return moves;
}

/** Moves `seat`'s horse; returns the new horses. */
export function applyMove(horses: readonly number[][], seat: number, move: Move) {
  return horses.map((team, s) =>
    team.map((p, h) => {
      if (s === seat && h === move.horse) return move.to;
      if (move.kick && s === move.kick.seat && h === move.kick.horse) return STABLE;
      return p;
    }),
  );
}

/** How far a team has come: steps walked by all four horses (a finished horse counts in full). */
export function progress(team: readonly number[]) {
  return team.reduce((sum, p) => sum + (p + 1), 0);
}
