/** The ground: what lies where, what it does to who walks there, and the shortest way to the wall for each gait. */
import { type Gait, PLACES, type Place } from './content.js';
import { H, type Land, PLOT, type State, type Tower, W, WALL } from './model.js';
import { placeAt } from './power.js';
import { WAY } from './tuning.js';

export const cellOf = (x: number, y: number): number =>
  Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)));
export const columnOf = (at: number): number => at % W;
export const rowOf = (at: number): number => Math.floor(at / W);
export const middleOf = (at: number) => ({ x: columnOf(at) + 0.5, y: rowOf(at) + 0.5 });

export const natureAt = (place: Place, at: number): string =>
  place.map[rowOf(at)]?.[columnOf(at)] ?? '.';
export const plotFree = (place: Place, at: number): boolean =>
  columnOf(at) >= PLOT.from && columnOf(at) < PLOT.to && natureAt(place, at) === '.';

/** What stands or lies in each cell this tick. */
export interface Ground {
  lands: (Land | undefined)[];
  towers: (Tower | undefined)[];
  water: boolean[];
  /** What blocks the way, -1 for ever, 1 until broken. */
  block: Int8Array;
  /** Where to go next from each cell, for each gait. */
  next: Record<Exclude<Gait, 'fly'>, Int16Array>;
}

const GAITS = ['walk', 'ram', 'swim', 'hop'] as const;

/** What crossing a cell costs a gait, in open cells. */
function toll(gait: (typeof GAITS)[number], block: number, water: boolean, land?: Land): number {
  if (block < 0) return Number.POSITIVE_INFINITY;
  if (block > 0) return gait === 'hop' ? WAY.hop : gait === 'ram' ? WAY.ram : WAY.block;
  if (water) return gait === 'swim' ? 0.7 : WAY.water;
  if (land?.kind === 'chong') return WAY.spikes;
  if (land?.kind === 'dau' && land.hp > 0) return WAY.fire;
  if (land?.kind === 'go') return WAY.mound;
  return 1;
}

const DIAGONAL = Math.SQRT2;
const STEPS = [
  [-1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [1, 0, 1],
  [-1, -1, DIAGONAL],
  [-1, 1, DIAGONAL],
  [1, -1, DIAGONAL],
  [1, 1, DIAGONAL],
] as const;

/** The next cell from every cell on the cheapest way to the wall. */
export function waysTo(cost: Float64Array): Int16Array {
  const far = new Float64Array(W * H).fill(Number.POSITIVE_INFINITY);
  const next = new Int16Array(W * H).fill(-1);
  const heap: number[] = [];
  const up = (i: number) => {
    let at = i;
    while (at > 0) {
      const over = (at - 1) >> 1;
      if (less(heap[over] as number, heap[at] as number)) break;
      [heap[over], heap[at]] = [heap[at] as number, heap[over] as number];
      at = over;
    }
  };
  const less = (a: number, b: number) =>
    (far[a] as number) < (far[b] as number) || (far[a] === far[b] && a <= b);
  const down = () => {
    let at = 0;
    for (;;) {
      let low = at;
      for (const child of [at * 2 + 1, at * 2 + 2])
        if (child < heap.length && !less(heap[low] as number, heap[child] as number)) low = child;
      if (low === at) return;
      [heap[low], heap[at]] = [heap[at] as number, heap[low] as number];
      at = low;
    }
  };
  for (let y = 0; y < H; y++) {
    const at = y * W + WALL;
    if (!Number.isFinite(cost[at] as number)) continue;
    far[at] = cost[at] as number;
    next[at] = at - 1;
    heap.push(at);
    up(heap.length - 1);
  }
  const done = new Uint8Array(W * H);
  while (heap.length) {
    const at = heap[0] as number;
    const last = heap.pop() as number;
    if (heap.length) {
      heap[0] = last;
      down();
    }
    if (done[at]) continue;
    done[at] = 1;
    const x = columnOf(at);
    const y = rowOf(at);
    for (const [dx, dy, long] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < WALL || nx >= W || ny < 0 || ny >= H) continue;
      const to = ny * W + nx;
      const price = cost[to] as number;
      if (!Number.isFinite(price) || done[to]) continue;
      // No squeezing between two corners, nor a way past the edge of what is blocked.
      if (dx && dy && ((cost[y * W + nx] as number) > 6 || (cost[ny * W + x] as number) > 6))
        continue;
      const all = (far[at] as number) + price * long;
      if (all < (far[to] as number)) {
        far[to] = all;
        next[to] = at;
        heap.push(to);
        up(heap.length - 1);
      }
    }
  }
  return next;
}

const kept = new Map<string, Pick<Ground, 'next'>>();

export function groundOf(state: State): Ground {
  const place = PLACES[placeAt(state.night)] as Place;
  const lands: (Land | undefined)[] = new Array(W * H);
  const towers: (Tower | undefined)[] = new Array(W * H);
  const water: boolean[] = new Array(W * H).fill(false);
  const block = new Int8Array(W * H);
  for (let at = 0; at < W * H; at++) {
    const nature = natureAt(place, at);
    if (nature === '#') block[at] = -1;
    else if (nature === '~') water[at] = true;
  }
  let key = `${placeAt(state.night)}`;
  for (const land of state.lands) {
    lands[land.at] = land;
    const stands = land.kind !== 'luy' || land.hp > 0;
    if (!stands) continue;
    if (land.kind === 'luy') block[land.at] = 1;
    if (land.kind === 'hao') water[land.at] = true;
    const burns = land.kind === 'dau' && land.hp > 0;
    key += `,${land.at}${land.kind}${burns ? '!' : ''}`;
  }
  for (const tower of state.towers) {
    towers[tower.at] = tower;
    if (tower.hp <= 0) continue;
    block[tower.at] = 1;
    key += `;${tower.at}`;
  }
  let found = kept.get(key);
  if (!found) {
    const ways = (gait: (typeof GAITS)[number]) =>
      waysTo(
        Float64Array.from({ length: W * H }, (_, at) =>
          toll(gait, block[at] as number, water[at] as boolean, lands[at]),
        ),
      );
    found = {
      next: { walk: ways('walk'), ram: ways('ram'), swim: ways('swim'), hop: ways('hop') },
    };
    if (kept.size > 64) kept.clear();
    kept.set(key, found);
  }
  return { lands, towers, water, block, next: found.next };
}
