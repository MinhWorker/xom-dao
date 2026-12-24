import { DATA } from './data.js';
import type { Dial, Goal, Level } from './model.js';
import { type Pose, STEPS } from './shadow.js';
import type { ThingId } from './things.js';

/** The chapters in order, and what a thing can be done to there besides being moved. */
export const CHAPTERS: readonly { name: string; levels: number; dials: readonly Dial[] }[] = [
  { name: 'Chái bếp', levels: 8, dials: ['roll'] },
  { name: 'Gánh hàng xén', levels: 8, dials: ['roll', 'turn'] },
  { name: 'Sân đình', levels: 8, dials: ['roll', 'size'] },
  { name: 'Hai ngọn đèn', levels: 8, dials: ['roll', 'size'] },
  { name: 'Đêm hội cổ tích', levels: 8, dials: ['roll', 'turn', 'size'] },
];

function readGoal(text: string): Goal {
  const [thing, ...numbers] = text.split(' ');
  const [x, y, roll, turn, size] = numbers.map(Number) as [number, number, number, number, number];
  return { thing: thing as ThingId, pose: { x, y, roll, turn, size } };
}

export const LEVELS: readonly Level[] = CHAPTERS.flatMap(({ levels, dials }, chapter) => {
  const first = CHAPTERS.slice(0, chapter).reduce((n, it) => n + it.levels, 0);
  return DATA.slice(first, first + levels).map(({ id, lamps, goal }): Level => {
    const goals = goal.split(', ').map(readGoal);
    return {
      id,
      chapter,
      dials,
      lamps: lamps ? [-lamps, lamps] : [0],
      goals,
      par: goals.length + 1 + Math.floor(goals.length / 4),
    };
  });
});

/** Things wait in two columns at the sides of the wall. */
const SPOTS = [
  [-4.4, -2.6],
  [4.4, 2.6],
  [-4.4, 2.6],
  [4.4, -2.6],
  [-4.4, 0],
  [4.4, 0],
  [0, -3.8],
  [0, 3.8],
] as const;

/** How the things lie at the start: the same every time, and none the way it has to be. */
export function startOf(level: Level, index: number): Pose[] {
  // A small sequence of its own for each level.
  let seed = index * 7919 + 17;
  const next = (n: number) => {
    seed = (seed * 1103 + 12345) % 65521;
    return seed % n;
  };
  return level.goals.map(({ pose }, i) => {
    const [x, y] = SPOTS[(i + index) % SPOTS.length] as readonly [number, number];
    const start: Pose = { ...pose, x, y, roll: (pose.roll + 4 + next(STEPS - 7)) % STEPS };
    if (level.dials.includes('turn')) start.turn = (pose.turn + 3 + next(STEPS - 5)) % STEPS;
    if (level.dials.includes('size')) start.size = (pose.size + 2 + next(4)) % 7;
    return start;
  });
}
