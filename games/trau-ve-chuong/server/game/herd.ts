/** How a swipe moves everything on a field. Shared by the rules, the client's hints and the level maker. */

export const DIRS = ['U', 'R', 'D', 'L'] as const;
export type Dir = (typeof DIRS)[number];
const STEP: Record<Dir, readonly [dx: number, dy: number]> = {
  U: [0, -1],
  R: [1, 0],
  D: [0, 1],
  L: [-1, 0],
};
const BACK: Record<Dir, Dir> = { U: 'D', R: 'L', D: 'U', L: 'R' };

/** `trau` slides until something stops it, `nghe` takes one step, `li` only moves when it is rammed. */
export type Kind = 'trau' | 'nghe' | 'li';
/** `rice` and `stump` stand in the way; a `ditch` holds any beast that gets in. */
export type Ground = 'mud' | 'rice' | 'stump' | 'ditch';

export interface Field {
  width: number;
  height: number;
  ground: Ground[];
  /** The beasts, each with the cell of its own pen. */
  beasts: { kind: Kind; from: number; pen: number }[];
  ducks: number[];
  hay: number[];
}

/** Where everything is: cells of the field. `hay` holds what has not been eaten. */
export interface Herd {
  beasts: number[];
  ducks: number[];
  hay: number[];
}

/** What stopped a beast: `edge` is the rim of the field, `none` its own short legs. */
export type Stop = 'edge' | 'rice' | 'stump' | 'ditch' | 'hay' | 'beast' | 'duck' | 'none';

export interface Slide {
  from: number;
  to: number;
  /** Cells the whole herd has run before this one sets out: a rammed beast waits for the blow. */
  after: number;
  stop: Stop;
  /** The beast or duck it ran into, -1 for none. */
  into: number;
}

export interface Swipe {
  herd: Herd;
  /** By beast. */
  beasts: Slide[];
  /** By duck: they go once the beasts have stopped. */
  ducks: Slide[];
  /** The haystacks eaten, by the beast that did it. */
  eaten: { hay: number; by: number }[];
  /** Whether anything changed. */
  moved: boolean;
}

export const herdOf = ({ beasts, ducks, hay }: Field): Herd => ({
  beasts: beasts.map((b) => b.from),
  ducks: ducks.slice(),
  hay: hay.slice(),
});

/** Every beast is in its own pen. */
export const penned = (field: Field, herd: Herd) =>
  field.beasts.every((b, i) => b.pen === herd.beasts[i]);

/** The next cell that way, -1 past the edge. */
function next({ width, height }: Field, cell: number, dir: Dir): number {
  const [dx, dy] = STEP[dir];
  const x = (cell % width) + dx;
  const y = Math.floor(cell / width) + dy;
  return x < 0 || y < 0 || x >= width || y >= height ? -1 : y * width + x;
}

/** Those furthest that way first, so that each finds the ones ahead already standing. */
function foremost(field: Field, cells: readonly number[], dir: Dir): number[] {
  const [dx, dy] = STEP[dir];
  const along = (cell: number) => (cell % field.width) * dx + Math.floor(cell / field.width) * dy;
  return cells
    .map((_, i) => i)
    .sort((a, b) => along(cells[b] as number) - along(cells[a] as number) || a - b);
}

/**
 * One swipe: buffaloes slide that way, calves take a step, a stubborn one goes when a buffalo with
 * a run-up rams it; whoever meets hay stops and eats it. Then the ducks flee the other way.
 */
export function swipe(field: Field, before: Herd, dir: Dir): Swipe {
  const herd: Herd = {
    beasts: before.beasts.slice(),
    ducks: before.ducks.slice(),
    hay: before.hay.slice(),
  };
  const eaten: Swipe['eaten'] = [];

  /** What stands in a cell, if anything. */
  const block = (cell: number): { stop: Stop; into: number } | null => {
    if (cell < 0) return { stop: 'edge', into: -1 };
    const ground = field.ground[cell];
    if (ground === 'rice' || ground === 'stump') return { stop: ground, into: -1 };
    const beast = herd.beasts.indexOf(cell);
    if (beast >= 0) return { stop: 'beast', into: beast };
    const duck = herd.ducks.indexOf(cell);
    if (duck >= 0) return { stop: 'duck', into: duck };
    return herd.hay.includes(cell) ? { stop: 'hay', into: -1 } : null;
  };

  const beasts: Slide[] = before.beasts.map((cell) => ({
    from: cell,
    to: cell,
    after: 0,
    stop: 'none',
    into: -1,
  }));

  const run = (i: number, after: number, most: number) => {
    const slide = beasts[i] as Slide;
    slide.after = after;
    let steps = 0;
    while (steps < most) {
      const ahead = next(field, slide.to, dir);
      const wall = block(ahead);
      if (wall) {
        Object.assign(slide, wall);
        if (wall.stop === 'hay') {
          herd.hay.splice(herd.hay.indexOf(ahead), 1);
          eaten.push({ hay: ahead, by: i });
        }
        break;
      }
      slide.to = ahead;
      herd.beasts[i] = ahead;
      steps++;
      if (field.ground[ahead] === 'ditch') {
        slide.stop = 'ditch';
        break;
      }
    }
    if (slide.stop === 'beast' && steps > 0 && field.beasts[slide.into]?.kind === 'li')
      run(slide.into, after + steps, Number.POSITIVE_INFINITY);
  };

  for (const i of foremost(field, before.beasts, dir)) {
    const kind = field.beasts[i]?.kind;
    if (kind !== 'li') run(i, 0, kind === 'nghe' ? 1 : Number.POSITIVE_INFINITY);
  }

  const away = BACK[dir];
  const ducks: Slide[] = before.ducks.map((cell) => ({
    from: cell,
    to: cell,
    after: 0,
    stop: 'none',
    into: -1,
  }));
  for (const i of foremost(field, before.ducks, away)) {
    const slide = ducks[i] as Slide;
    for (;;) {
      const ahead = next(field, slide.to, away);
      const wall = block(ahead);
      if (wall) {
        Object.assign(slide, wall);
        break;
      }
      slide.to = ahead;
      herd.ducks[i] = ahead;
    }
  }

  const moved = eaten.length > 0 || [...beasts, ...ducks].some((s) => s.from !== s.to);
  return { herd, beasts, ducks, eaten, moved };
}

const keyOf = ({ beasts, ducks, hay }: Herd) =>
  String.fromCharCode(
    ...beasts,
    99,
    // Two ducks are as good as each other.
    ...ducks.slice().sort((a, b) => a - b),
    99,
    ...hay,
  );

/** One of the positions a search has reached. */
export interface Reached {
  herd: Herd;
  /** The one it came from, by its place in the list; -1 for the first. */
  before: number;
  by: Dir | null;
  steps: number;
}

/**
 * All positions within reach, nearest first. Stops at `done`, which is then the last of the list, or after
 * `most` positions.
 */
export function explore(
  field: Field,
  start: Herd,
  most: number,
  done: (herd: Herd) => boolean = () => false,
): Reached[] {
  const reached: Reached[] = [{ herd: start, before: -1, by: null, steps: 0 }];
  if (done(start)) return reached;
  const seen = new Set([keyOf(start)]);
  for (let i = 0; i < reached.length && reached.length < most; i++) {
    const { herd, steps } = reached[i] as Reached;
    for (const dir of DIRS) {
      const { herd: after, moved } = swipe(field, herd, dir);
      if (!moved) continue;
      const key = keyOf(after);
      if (seen.has(key)) continue;
      seen.add(key);
      reached.push({ herd: after, before: i, by: dir, steps: steps + 1 });
      if (done(after)) return reached;
    }
  }
  return reached;
}

/** The swipes that led to a position. */
export function wayTo(reached: readonly Reached[], index: number): Dir[] {
  const way: Dir[] = [];
  for (let at = reached[index]; at?.by; at = reached[at.before]) way.unshift(at.by);
  return way;
}

/** The most positions a hint looks at; the level maker keeps every level well under it. */
export const MOST_POSITIONS = 60_000;

/** The shortest way home from here; `null` when there is none any more. */
export function solve(field: Field, herd: Herd): Dir[] | null {
  const reached = explore(field, herd, MOST_POSITIONS, (h) => penned(field, h));
  const last = reached.length - 1;
  return penned(field, (reached[last] as Reached).herd) ? wayTo(reached, last) : null;
}
