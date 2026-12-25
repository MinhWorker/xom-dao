/** What a step does in a yard of boxes, and the search for the fewest pushes. */

export const DIRS = ['U', 'R', 'D', 'L'] as const;
export type Dir = (typeof DIRS)[number];
export type Ground = 'floor' | 'wall' | 'water' | 'plate' | 'gate';
/** A barrel rolls on until something stops it. */
export type Kind = 'crate' | 'barrel';

export interface Field {
  width: number;
  height: number;
  ground: Ground[];
  start: number;
  boxes: { kind: Kind; at: number }[];
  pups: number[];
}

export interface Yard {
  kid: number;
  /** Where each box stands; `SUNK` once it fills water. */
  boxes: number[];
  /** Water cells a box has filled. */
  filled: number[];
  /** The puppies found, by number, in the order they follow. */
  found: number[];
}

export const SUNK = -1;

export interface Push {
  box: number;
  from: number;
  to: number;
  sunk: boolean;
}
export interface Step {
  moved: boolean;
  from: number;
  to: number;
  push: Push | null;
  /** A box that would not move. */
  stuck: number;
  /** The puppy found by this step, or -1. */
  pup: number;
  yard: Yard;
}

export const yardOf = (field: Field): Yard => ({
  kid: field.start,
  boxes: field.boxes.map((b) => b.at),
  filled: [],
  found: [],
});

/** The cell beside this one, or -1 outside the yard. */
export function beside({ width, height }: Field, cell: number, dir: Dir): number {
  const x = cell % width;
  switch (dir) {
    case 'U':
      return cell >= width ? cell - width : -1;
    case 'D':
      return cell < width * (height - 1) ? cell + width : -1;
    case 'L':
      return x > 0 ? cell - 1 : -1;
    case 'R':
      return x < width - 1 ? cell + 1 : -1;
  }
}

/** Gates stand open while a box is on every plate. */
export const gatesOpen = ({ ground }: Field, { boxes }: Yard) =>
  ground.every((g, i) => g !== 'plate' || boxes.includes(i));

export const allFound = (field: Field, yard: Yard) => yard.found.length === field.pups.length;

function solid(field: Field, cell: number, open: boolean): boolean {
  const ground = field.ground[cell];
  return cell < 0 || ground === 'wall' || (ground === 'gate' && !open);
}

const isWater = (field: Field, yard: Yard, cell: number) =>
  field.ground[cell] === 'water' && !yard.filled.includes(cell);

const waits = (field: Field, yard: Yard, cell: number) =>
  field.pups.some((at, i) => at === cell && !yard.found.includes(i));

/** Where a box ends up when pushed; `null` when it does not budge. */
function pushed(field: Field, yard: Yard, box: number, dir: Dir, open: boolean): Push | null {
  const from = yard.boxes[box] ?? SUNK;
  let to = from;
  for (;;) {
    const next = beside(field, to, dir);
    if (solid(field, next, open) || yard.boxes.includes(next) || waits(field, yard, next)) break;
    to = next;
    if (isWater(field, yard, to)) return { box, from, to, sunk: true };
    if (field.boxes[box]?.kind !== 'barrel') break;
  }
  return to === from ? null : { box, from, to, sunk: false };
}

export function move(field: Field, yard: Yard, dir: Dir): Step {
  const from = yard.kid;
  const to = beside(field, from, dir);
  const still: Step = { moved: false, from, to: from, push: null, stuck: -1, pup: -1, yard };
  const open = gatesOpen(field, yard);
  if (solid(field, to, open) || isWater(field, yard, to)) return still;
  const box = yard.boxes.indexOf(to);
  const push = box < 0 ? null : pushed(field, yard, box, dir, open);
  if (box >= 0 && !push) return { ...still, stuck: box };
  const pup = field.pups.findIndex((at, i) => at === to && !yard.found.includes(i));
  return {
    moved: true,
    from,
    to,
    push,
    stuck: -1,
    pup,
    yard: {
      kid: to,
      boxes: push
        ? yard.boxes.map((at, i) => (i === box ? (push.sunk ? SUNK : push.to) : at))
        : yard.boxes,
      filled: push?.sunk ? [...yard.filled, push.to] : yard.filled,
      found: pup < 0 ? yard.found : [...yard.found, pup],
    },
  };
}

/** The way there without pushing anything; `null` when there is none. */
export function walkTo(field: Field, yard: Yard, goal: number): Dir[] | null {
  if (goal === yard.kid) return [];
  const { came } = reach(field, yard);
  return came[goal] === undefined ? null : wayOf(field, came, goal);
}

const AWAY: Record<Dir, Dir> = { U: 'D', D: 'U', L: 'R', R: 'L' };

function wayOf(field: Field, came: (Dir | null | undefined)[], goal: number): Dir[] {
  const way: Dir[] = [];
  let at = goal;
  for (let dir = came[at]; dir; dir = came[at]) {
    way.push(dir);
    at = beside(field, at, AWAY[dir]);
  }
  return way.reverse();
}

/** All cells the kid can walk to, and the step that came into each. */
function reach(field: Field, yard: Yard) {
  const open = gatesOpen(field, yard);
  const came: (Dir | null | undefined)[] = new Array(field.ground.length).fill(undefined);
  came[yard.kid] = null;
  const cells = [yard.kid];
  for (const cell of cells)
    for (const dir of DIRS) {
      const next = beside(field, cell, dir);
      if (next < 0 || came[next] !== undefined || solid(field, next, open)) continue;
      if (isWater(field, yard, next) || yard.boxes.includes(next)) continue;
      came[next] = dir;
      cells.push(next);
    }
  return { came, cells };
}

/** A hint may look at this many positions; no level has more. */
export const MOST_POSITIONS = 40_000;

type Came = (Dir | null | undefined)[];
interface Node {
  yard: Yard;
  /** Where the kid can walk to there. */
  came: Came;
  /** The node before and the push that led here. */
  back: number;
  stand: number;
  dir: Dir;
}

/**
 * The search over pushes, walking being free: every position once, nearest first. `way` is the shortest to all
 * puppies (every step of it), `null` when there is none; with `all` it goes on to count every position.
 */
export function search(field: Field, from: Yard, most = MOST_POSITIONS, all = false) {
  const nodes: Node[] = [];
  const seen = new Set<string>();
  /** Every cell the kid or a box can come to. */
  const touched = new Set<number>();
  let end = -1;
  const kinds = (yard: Yard, kind: Kind) =>
    yard.boxes
      .filter((at, i) => at !== SUNK && field.boxes[i]?.kind === kind)
      .sort((a, b) => a - b)
      .join();
  const add = (yard: Yard, back: number, stand: number, dir: Dir) => {
    const { came, cells } = reach(field, yard);
    if (all) for (const cell of [...cells, ...yard.boxes, ...yard.filled]) touched.add(cell);
    // Whoever can be walked to is as good as found.
    const near = field.pups.flatMap((at, i) =>
      !yard.found.includes(i) && came[at] !== undefined ? [i] : [],
    );
    const now = near.length ? { ...yard, found: [...yard.found, ...near] } : yard;
    const key = [
      Math.min(...cells),
      kinds(now, 'crate'),
      kinds(now, 'barrel'),
      [...now.filled].sort((a, b) => a - b).join(),
      [...now.found].sort().join(''),
    ].join('|');
    if (seen.has(key)) return;
    seen.add(key);
    nodes.push({ yard: now, came, back, stand, dir });
    if (end < 0 && allFound(field, now)) end = nodes.length - 1;
  };
  add(from, -1, from.kid, 'U');
  for (let i = 0; i < nodes.length && nodes.length < most && (all || end < 0); i++) {
    const { yard, came } = nodes[i] as Node;
    if (allFound(field, yard)) continue;
    yard.boxes.forEach((at) => {
      if (at === SUNK) return;
      for (const dir of DIRS) {
        const stand = beside(field, at, AWAY[dir]);
        if (stand < 0 || came[stand] === undefined) continue;
        const step = move(field, { ...yard, kid: stand }, dir);
        if (step.push) add(step.yard, i, stand, dir);
      }
    });
  }
  return { count: nodes.length, touched, way: end < 0 ? null : written(field, from, nodes, end) };
}

/** Every step from `from` to the node `end`, the puppies on the way picked up. */
function written(field: Field, from: Yard, nodes: Node[], end: number): Dir[] {
  const path: Node[] = [];
  for (let i = end; i > 0; i = (nodes[i] as Node).back) path.push(nodes[i] as Node);
  const way: Dir[] = [];
  let yard = from;
  const go = (steps: readonly Dir[]) => {
    for (const dir of steps) {
      yard = move(field, yard, dir).yard;
      way.push(dir);
    }
  };
  const fetch = (wanted: readonly number[]) => {
    for (const i of wanted)
      if (!yard.found.includes(i)) go(walkTo(field, yard, field.pups[i] ?? 0) ?? []);
  };
  let before = nodes[0] as Node;
  for (const node of path.reverse()) {
    fetch(before.yard.found);
    go(walkTo(field, yard, node.stand) ?? []);
    go([node.dir]);
    before = node;
  }
  fetch(before.yard.found);
  return way;
}

export const solve = (field: Field, yard: Yard) => search(field, yard).way;

export function pushesOf(field: Field, way: readonly Dir[]): number {
  let yard = yardOf(field);
  let pushes = 0;
  for (const dir of way) {
    const step = move(field, yard, dir);
    if (step.push) pushes++;
    yard = step.yard;
  }
  return pushes;
}
