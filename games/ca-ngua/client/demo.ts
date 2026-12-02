/** A staged Match for `?demo` and `?splash`: horses racing, one kick lined up, a horse home. */
import {
  applyMove,
  GATE,
  type Last,
  legalMoves,
  type Move,
  STABLE,
  TOP,
  type View,
} from '../server/game/model.js';

export function demoView(): View {
  return {
    players: ['me', 'b', 'c', 'd'],
    colors: [0, 1, 2, 3],
    horses: [
      [8, 20, STABLE, TOP],
      [STABLE, 1, 30, STABLE],
      [17, STABLE, STABLE, GATE + 2],
      [STABLE, 40, 9, STABLE],
    ],
    turn: 0,
    phase: 'move',
    dice: 6,
    last: { kind: 'roll', seat: 0, value: 6, stuck: false },
    step: 40,
    rankings: [],
    winner: null,
    clock: 30_000,
  };
}

/** A scripted run from the staged Match for `?demo=play`: each step and the view after it. */
export function demoSteps(start: View): { last: Last; after: View }[] {
  const steps: { last: Last; after: View }[] = [];
  let v = start;
  const roll = (seat: number, value: number) => {
    const stuck = legalMoves(v, seat, value).length === 0;
    const last: Last = { kind: 'roll', seat, value, stuck };
    v = { ...v, turn: seat, phase: 'move', dice: value, last, step: v.step + 1 };
    steps.push({ last, after: v });
  };
  const move = (horse: number) => {
    const m = legalMoves(v, v.turn, v.dice ?? 0).find((x) => x.horse === horse) as Move;
    const last: Last = { kind: 'move', seat: v.turn, ...m };
    v = {
      ...v,
      horses: applyMove(v.horses, v.turn, m),
      phase: 'roll',
      dice: null,
      last,
      step: v.step + 1,
    };
    steps.push({ last, after: v });
  };
  v = { ...start, phase: 'roll', dice: null };
  roll(0, 6);
  move(0);
  roll(0, 6);
  move(2);
  roll(1, 2);
  return steps;
}
