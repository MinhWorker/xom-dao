/** Where everything lies in a bay: made from its number alone, the same for everybody. */
import { cos, random, randomInt, type Seeded, sin } from '@xomdao/solo';
import { BAYS, type Bay, BY_SIZE, DIRT, FINDS_EACH, SPAN, TRASH } from './content.js';
import { FARTHER, RAFT } from './tuning.js';

export interface Spot {
  x: number;
  y: number;
}
export interface Rock extends Spot {
  r: number;
}

export interface Layout {
  bay: Bay;
  r: number;
  raft: Spot;
  rocks: Rock[];
  /** The pieces: where, and what (places in `TRASH`). */
  n: number;
  x: Float64Array;
  y: Float64Array;
  kind: Uint8Array;
  /** All of their dirt, and their weight. */
  dirt: number;
  kg: number;
  finds: Spot[];
  nets: Spot[];
  letter: Spot | null;
}

const TAU = 6.283185307179586;
/** The grid the pieces are looked up by: the side of a cell. */
const CELL = 5;

/** What a bay is like; past the last one, the open sea. */
export function bayOf(index: number): Bay {
  const known = BAYS[index];
  if (known) return known;
  const n = index - BAYS.length;
  return {
    name: 'Khơi Xa',
    says: `Rác trôi giữa biển, chặng ${n + 1}`,
    r: 290,
    count: [400, 1000, 2400, 3300, 2400, 240 + Math.min(80, n * 16)],
    coast: [],
    rocks: 5 + (n % 4) * 3,
    nets: 5,
    ...(n % 2 ? { flow: [1.6, -0.8] } : { spin: n % 4 ? -1 : 1 }),
    guests: 3000 * FARTHER ** (n + 1),
  };
}

/** What a kilo in this bay counts for. */
export const richness = (index: number): number => {
  let rich = 1;
  for (let i = BAYS.length; i <= index; i++) rich *= FARTHER;
  return rich;
};

class Grid {
  readonly side: number;
  readonly cells: number[][];
  constructor(readonly r: number) {
    this.side = Math.ceil((2 * r) / CELL) + 1;
    this.cells = Array.from({ length: this.side * this.side }, () => []);
  }
  column(v: number) {
    return Math.max(0, Math.min(this.side - 1, Math.floor((v + this.r) / CELL)));
  }
  add(i: number, x: number, y: number) {
    this.cells[this.column(y) * this.side + this.column(x)]?.push(i);
  }
  /** Calls `visit` with all in the cells within `far` of a place. */
  near(x: number, y: number, far: number, visit: (i: number) => void) {
    const left = this.column(x - far);
    const right = this.column(x + far);
    const bottom = this.column(y + far);
    for (let row = this.column(y - far); row <= bottom; row++)
      for (let column = left; column <= right; column++)
        for (const i of this.cells[row * this.side + column] ?? []) visit(i);
  }
}

interface Made extends Layout {
  grid: Grid;
}

function make(index: number): Made {
  const bay = bayOf(index);
  const seeded: Seeded = { rng: 7001 + index * 7919 };
  const { r } = bay;
  const heap = index === BAYS.length - 1;
  const raft = heap ? { x: -r * 0.66, y: r * 0.3 } : { x: 0, y: 0 };
  const rocks: Rock[] = [];
  for (const [from, to] of bay.coast) {
    const step = 0.02;
    for (let a = from; a <= to; a += step * (0.7 + random(seeded) * 0.5)) {
      const size = r * (0.09 + random(seeded) * 0.1);
      const far = r * (1.02 + random(seeded) * 0.09);
      rocks.push({ x: cos(a * TAU) * far, y: sin(a * TAU) * far, r: size });
    }
  }
  const free = (x: number, y: number, room: number) =>
    Math.sqrt((x - raft.x) ** 2 + (y - raft.y) ** 2) > RAFT.r + 3.5 + room &&
    rocks.every((o) => Math.sqrt((x - o.x) ** 2 + (y - o.y) ** 2) > o.r + room);
  const inside = (room: number): Spot => {
    for (;;) {
      const x = (random(seeded) * 2 - 1) * r;
      const y = (random(seeded) * 2 - 1) * r;
      if (Math.sqrt(x * x + y * y) < r - room) return { x, y };
    }
  };
  for (let i = 0, tries = 0; i < bay.rocks && tries < 400; tries++) {
    const size = r * (0.025 + random(seeded) * 0.04) + 0.6;
    const { x, y } = inside(size + 4);
    if (!free(x, y, size + 6)) continue;
    rocks.push({ x, y, r: size });
    i++;
  }

  // Trash drifts together: a few long waves say where it lies thick.
  const waves = Array.from({ length: 5 }, () => ({
    x: ((random(seeded) * 2 - 1) * 11) / r,
    y: ((random(seeded) * 2 - 1) * 11) / r,
    at: random(seeded) * TAU,
  }));
  const thick = (x: number, y: number) => {
    let sum = 0;
    for (const w of waves) sum += sin(x * w.x + y * w.y + w.at);
    const drift = Math.max(0, Math.min(1, 0.5 + sum * 0.24));
    if (!heap) return drift;
    // The island of trash: packed in the middle, arms around it.
    const far = Math.sqrt(x * x + y * y) / r;
    return Math.max(far < 0.42 ? 1 : 0, drift * (1.1 - far));
  };

  const n = bay.count.reduce((sum, count) => sum + count, 0);
  const layout: Made = {
    ...{ bay, r, raft, rocks, n },
    ...{ x: new Float64Array(n), y: new Float64Array(n), kind: new Uint8Array(n) },
    ...{ dirt: 0, kg: 0, finds: [], nets: [], letter: null },
    grid: new Grid(r),
  };
  let i = 0;
  // The largest first: they keep apart, the rest lies between and over them.
  for (let size = bay.count.length - 1; size >= 0; size--) {
    const span = SPAN[size] ?? 1;
    const first = i;
    for (let k = 0; k < (bay.count[size] ?? 0); k++, i++) {
      let spot = inside(span * 0.5);
      for (let tries = 0; tries < 60; tries++) {
        const { x, y } = spot;
        const dense = thick(x, y);
        let good = random(seeded) < 0.06 + 0.94 * dense * dense && free(x, y, span * 0.4);
        if (good && size > 1) {
          const apart = span * (size > 3 ? 0.8 : 0.62);
          layout.grid.near(x, y, apart, (j) => {
            if (j < first) return;
            const dx = (layout.x[j] ?? 0) - x;
            const dy = (layout.y[j] ?? 0) - y;
            if (dx * dx + dy * dy < apart * apart) good = false;
          });
        }
        if (good) break;
        spot = inside(span * 0.5);
      }
      if (!free(spot.x, spot.y, 0)) spot = { x: raft.x + RAFT.r + 5, y: raft.y + 5 };
      const kinds = BY_SIZE[size] ?? [];
      const kind = kinds[randomInt(seeded, kinds.length)] ?? 0;
      layout.x[i] = Math.round(spot.x * 100) / 100;
      layout.y[i] = Math.round(spot.y * 100) / 100;
      layout.kind[i] = kind;
      layout.grid.add(i, spot.x, spot.y);
      layout.dirt += DIRT[size] ?? 1;
      layout.kg += TRASH[kind]?.kg ?? 1;
    }
  }
  const lone = (): Spot => {
    for (;;) {
      const spot = inside(r * 0.12 + 2);
      const others = [...layout.finds, ...layout.nets];
      const far = (o: Spot) => Math.sqrt((o.x - spot.x) ** 2 + (o.y - spot.y) ** 2);
      if (free(spot.x, spot.y, r * 0.12) && others.every((o) => far(o) > r * 0.22)) return spot;
    }
  };
  if (index < BAYS.length) {
    for (let k = 0; k < FINDS_EACH; k++) layout.finds.push(lone());
    layout.letter = heap ? { x: 0, y: 0 } : lone();
  }
  for (let k = 0; k < bay.nets; k++) layout.nets.push(lone());
  return layout;
}

const made = new Map<number, Made>();
function known(index: number): Made {
  let layout = made.get(index);
  if (!layout) {
    if (made.size > 12) made.clear();
    layout = make(index);
    made.set(index, layout);
  }
  return layout;
}

export const layoutOf = (index: number): Layout => known(index);

/** Calls `visit` with each piece whose cell is within `far` of a place, taken or not. */
export function around(
  index: number,
  x: number,
  y: number,
  far: number,
  visit: (piece: number) => void,
) {
  known(index).grid.near(x, y, far, visit);
}
