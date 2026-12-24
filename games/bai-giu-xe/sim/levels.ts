/**
 * Prints the lots of the places it is given; `npm run levels -w @xomdao/game-bai-giu-xe` runs it once for each
 * place, side by side, and keeps them in `server/game/data.ts`. For each level it fills lots at random, drives
 * everything out at random, lets the customers come nearly in that order, so that there is a way, and
 * keeps the lot that a careless player gets stuck in about as often as its plan says.
 */
import { type Level, readLevel, writeLevel } from '../server/game/levels.js';
import {
  cellsOf,
  DIRS,
  type Dir,
  drive,
  drives,
  emptied,
  type Kind,
  LENGTH,
  type Lot,
  type Move,
  type Parked,
  parkedAt,
  standing,
  type Vehicle,
} from '../server/game/lot.js';
import { solve } from '../server/game/solve.js';

/** What the lots of one level are drawn from. */
interface Plan {
  size: [width: number, height: number];
  /** How many of each kind: m, d (bicycle), l (cyclo), g (three-wheeler). */
  herd: Partial<Record<'m' | 'd' | 'l' | 'g', number>>;
  colours: number;
  bays: number;
  locked?: number;
  blocked?: number;
  fences?: string;
  /** How many of ten careless players get stuck. */
  hard: number;
  /** Moves that take nobody out, at least. */
  extra?: number;
}

const PLACES: Record<string, Plan[]> = {
  cho: [
    { size: [4, 3], herd: { m: 4 }, colours: 3, bays: 3, hard: 0 },
    { size: [4, 4], herd: { m: 6 }, colours: 3, bays: 3, hard: 1 },
    { size: [5, 4], herd: { m: 7 }, colours: 3, bays: 3, hard: 2 },
    { size: [5, 4], herd: { m: 8 }, colours: 4, bays: 3, hard: 4 },
    { size: [5, 5], herd: { m: 9 }, colours: 4, bays: 3, hard: 5, blocked: 1 },
    { size: [6, 4], herd: { m: 10 }, colours: 5, bays: 4, hard: 5 },
    { size: [6, 5], herd: { m: 11 }, colours: 4, bays: 3, hard: 6, blocked: 2 },
    { size: [6, 5], herd: { m: 12 }, colours: 5, bays: 4, hard: 7, fences: 'L' },
    { size: [6, 5], herd: { m: 12 }, colours: 5, bays: 3, hard: 8, blocked: 1 },
    { size: [7, 5], herd: { m: 14 }, colours: 5, bays: 4, hard: 8, fences: 'U' },
    { size: [7, 5], herd: { m: 15 }, colours: 6, bays: 4, hard: 9, blocked: 1 },
    { size: [7, 6], herd: { m: 17 }, colours: 6, bays: 4, hard: 9, blocked: 2, fences: 'L' },
  ],
  truong: [
    { size: [4, 3], herd: { d: 3, m: 2 }, colours: 3, bays: 2, hard: 2, fences: 'LU', extra: 1 },
    { size: [4, 4], herd: { d: 4, m: 4 }, colours: 3, bays: 2, hard: 4, fences: 'LUD', extra: 1 },
    { size: [5, 4], herd: { d: 5, m: 4 }, colours: 4, bays: 2, hard: 5, fences: 'LUD', extra: 1 },
    { size: [5, 4], herd: { d: 5, m: 5 }, colours: 4, bays: 2, hard: 6, fences: 'LU', extra: 1 },
    { size: [5, 5], herd: { d: 5, m: 7 }, colours: 4, bays: 3, hard: 6, fences: 'LUD', extra: 2 },
    { size: [6, 4], herd: { d: 6, m: 6 }, colours: 5, bays: 3, hard: 7, fences: 'LUD', extra: 2 },
    {
      size: [5, 5],
      herd: { d: 11 },
      colours: 4,
      bays: 2,
      hard: 7,
      fences: 'LUD',
      blocked: 2,
      extra: 2,
    },
    { size: [6, 5], herd: { d: 7, m: 7 }, colours: 5, bays: 3, hard: 8, fences: 'LUD', extra: 2 },
    { size: [6, 5], herd: { d: 6, m: 8 }, colours: 5, bays: 2, hard: 8, fences: 'LU', extra: 2 },
    { size: [6, 5], herd: { d: 8, m: 7 }, colours: 5, bays: 3, hard: 9, fences: 'LUD', extra: 3 },
    { size: [7, 5], herd: { d: 8, m: 8 }, colours: 6, bays: 3, hard: 9, fences: 'LU', extra: 3 },
    {
      size: [7, 5],
      herd: { d: 8, m: 9 },
      colours: 6,
      bays: 3,
      hard: 9,
      fences: 'LUD',
      blocked: 1,
      extra: 3,
    },
  ],
  pho: [
    { size: [4, 3], herd: { l: 3, m: 1 }, colours: 3, bays: 2, hard: 2 },
    { size: [4, 4], herd: { l: 4, m: 2 }, colours: 3, bays: 2, hard: 4, extra: 1 },
    { size: [5, 4], herd: { l: 4, m: 4 }, colours: 4, bays: 2, hard: 5, extra: 1 },
    { size: [5, 4], herd: { l: 6, m: 2 }, colours: 4, bays: 2, hard: 6, extra: 1, fences: 'L' },
    { size: [5, 5], herd: { l: 5, m: 5 }, colours: 4, bays: 3, hard: 6, extra: 1, fences: 'U' },
    { size: [6, 4], herd: { l: 5, m: 5 }, colours: 5, bays: 3, hard: 7, extra: 2, fences: 'L' },
    { size: [5, 5], herd: { l: 5, m: 4, d: 3 }, colours: 5, bays: 2, hard: 8, extra: 2 },
    { size: [6, 5], herd: { l: 7, m: 5 }, colours: 5, bays: 3, hard: 8, extra: 2, fences: 'LU' },
    { size: [6, 5], herd: { l: 8, m: 4 }, colours: 5, bays: 2, hard: 9, extra: 2, blocked: 1 },
    {
      size: [6, 5],
      herd: { l: 6, m: 4, d: 4 },
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 2,
      fences: 'U',
    },
    { size: [7, 5], herd: { l: 8, m: 6 }, colours: 6, bays: 3, hard: 9, extra: 3, fences: 'L' },
    {
      size: [7, 5],
      herd: { l: 8, m: 6, d: 2 },
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 3,
      blocked: 1,
      fences: 'L',
    },
  ],
  rap: [
    { size: [4, 4], herd: { m: 6 }, locked: 1, colours: 3, bays: 3, hard: 2 },
    { size: [5, 4], herd: { m: 8 }, locked: 2, colours: 4, bays: 3, hard: 4 },
    { size: [5, 4], herd: { m: 6, d: 4 }, locked: 2, colours: 4, bays: 3, hard: 5, fences: 'L' },
    { size: [5, 5], herd: { m: 10 }, locked: 3, colours: 4, bays: 3, hard: 6 },
    { size: [5, 5], herd: { m: 6, l: 5 }, locked: 3, colours: 5, bays: 3, hard: 6, extra: 1 },
    {
      size: [6, 4],
      herd: { m: 6, d: 6 },
      locked: 3,
      colours: 5,
      bays: 3,
      hard: 7,
      fences: 'U',
      extra: 1,
    },
    { size: [6, 5], herd: { m: 12 }, locked: 4, colours: 5, bays: 3, hard: 8, blocked: 1 },
    {
      size: [6, 5],
      herd: { m: 7, l: 5 },
      locked: 4,
      colours: 5,
      bays: 3,
      hard: 8,
      fences: 'L',
      extra: 1,
    },
    { size: [6, 5], herd: { m: 6, l: 4, d: 4 }, locked: 4, colours: 6, bays: 3, hard: 9, extra: 1 },
    { size: [7, 5], herd: { m: 14 }, locked: 5, colours: 5, bays: 3, hard: 9, fences: 'U' },
    { size: [7, 5], herd: { m: 8, l: 6 }, locked: 5, colours: 6, bays: 3, hard: 9, extra: 2 },
    {
      size: [7, 6],
      herd: { m: 9, l: 5, d: 4 },
      locked: 5,
      colours: 6,
      bays: 4,
      hard: 9,
      extra: 2,
      blocked: 2,
      fences: 'L',
    },
  ],
  vua: [
    { size: [5, 3], herd: { g: 1, m: 4 }, colours: 3, bays: 2, hard: 2, extra: 1 },
    { size: [5, 4], herd: { g: 2, m: 5 }, colours: 3, bays: 3, hard: 4, extra: 1 },
    { size: [5, 4], herd: { g: 2, m: 3, d: 3 }, colours: 4, bays: 2, hard: 5, extra: 1 },
    { size: [5, 5], herd: { g: 3, m: 6 }, colours: 4, bays: 3, hard: 6, extra: 1 },
    { size: [6, 4], herd: { g: 3, m: 6 }, colours: 4, bays: 3, hard: 6, extra: 1, fences: 'L' },
    { size: [6, 5], herd: { g: 3, m: 5, l: 3 }, colours: 5, bays: 3, hard: 7, extra: 1 },
    {
      size: [6, 5],
      herd: { g: 4, m: 4, d: 5 },
      colours: 5,
      bays: 3,
      hard: 7,
      extra: 2,
      fences: 'U',
    },
    { size: [6, 5], herd: { g: 4, m: 8 }, colours: 5, bays: 3, hard: 8, extra: 2 },
    {
      size: [6, 5],
      herd: { g: 4, m: 4, l: 3 },
      colours: 5,
      bays: 2,
      hard: 8,
      extra: 2,
      blocked: 1,
    },
    { size: [7, 5], herd: { g: 4, m: 9 }, colours: 5, bays: 3, hard: 9, extra: 2, fences: 'L' },
    { size: [7, 5], herd: { g: 4, m: 5, l: 5 }, colours: 6, bays: 3, hard: 9, extra: 3 },
    {
      size: [7, 6],
      herd: { g: 5, m: 8, d: 5 },
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 3,
      blocked: 1,
      fences: 'U',
    },
  ],
  hoi: [
    { size: [5, 4], herd: { g: 1, l: 2, m: 3, d: 2 }, colours: 4, bays: 2, hard: 5, extra: 1 },
    { size: [5, 5], herd: { g: 2, l: 2, m: 4, d: 2 }, colours: 5, bays: 3, hard: 6, extra: 1 },
    {
      size: [6, 4],
      herd: { g: 2, l: 2, m: 4, d: 3 },
      locked: 2,
      colours: 5,
      bays: 3,
      hard: 7,
      extra: 1,
    },
    {
      size: [6, 5],
      herd: { g: 2, l: 3, m: 5, d: 3 },
      colours: 5,
      bays: 3,
      hard: 7,
      extra: 2,
      fences: 'L',
    },
    { size: [6, 5], herd: { g: 3, l: 3, m: 5 }, locked: 2, colours: 5, bays: 3, hard: 8, extra: 2 },
    {
      size: [6, 5],
      herd: { g: 2, l: 4, m: 4, d: 4 },
      locked: 2,
      colours: 6,
      bays: 3,
      hard: 8,
      extra: 2,
      fences: 'U',
    },
    {
      size: [6, 6],
      herd: { g: 3, l: 4, m: 5, d: 3 },
      locked: 3,
      colours: 6,
      bays: 3,
      hard: 8,
      extra: 2,
      blocked: 2,
    },
    {
      size: [7, 5],
      herd: { g: 3, l: 4, m: 6, d: 2 },
      locked: 2,
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 2,
    },
    {
      size: [7, 5],
      herd: { g: 3, l: 4, m: 5, d: 4 },
      locked: 3,
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 3,
      fences: 'L',
    },
    {
      size: [7, 6],
      herd: { g: 4, l: 4, m: 7, d: 3 },
      locked: 3,
      colours: 6,
      bays: 3,
      hard: 9,
      extra: 3,
      fences: 'LU',
    },
    {
      size: [7, 6],
      herd: { g: 4, l: 5, m: 7, d: 3 },
      locked: 4,
      colours: 7,
      bays: 4,
      hard: 9,
      extra: 3,
      blocked: 1,
    },
    {
      size: [8, 6],
      herd: { g: 4, l: 5, m: 9, d: 4 },
      locked: 4,
      colours: 7,
      bays: 4,
      hard: 9,
      extra: 3,
      blocked: 2,
      fences: 'L',
    },
  ],
};

/** Lots drawn for each level. */
const TRIES = Number(process.env.TRIES ?? 4000);
const PLAYERS = 60;
const KIND: Record<string, Kind> = { m: 'may', d: 'dap', l: 'lo', g: 'gac' };

function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A full lot whose customers have not come yet; `null` when not everything finds room. */
function fill(plan: Plan, rnd: () => number): Lot | null {
  const [width, height] = plan.size;
  const int = (n: number) => Math.floor(rnd() * n);
  const lot: Lot = {
    width,
    height,
    blocked: new Array<boolean>(width * height).fill(false),
    fences: DIRS.filter((d) => plan.fences?.includes(d)),
    vehicles: [],
    queue: [],
    bays: plan.bays,
  };
  for (let n = plan.blocked ?? 0; n > 0; ) {
    const cell = int(width * height);
    if (lot.blocked[cell]) continue;
    lot.blocked[cell] = true;
    n--;
  }
  const kinds = (['g', 'l', 'm', 'd'] as const).flatMap((k) =>
    new Array<Kind>(plan.herd[k] ?? 0).fill(KIND[k] as Kind),
  );
  for (const kind of kinds) {
    const long = LENGTH[kind];
    let placed = false;
    for (let n = 0; n < 60 && !placed; n++) {
      const dir = DIRS[int(4)] as Dir;
      if (kind !== 'dap' && kind !== 'lo' && lot.fences.includes(dir)) continue;
      const upright = dir === 'U' || dir === 'D';
      const [w, h] = upright ? [1, long] : [long, 1];
      if (w > width || h > height) continue;
      const [x, y] = [int(width - w + 1), int(height - h + 1)];
      const nose = dir === 'R' || dir === 'D' ? (y + h - 1) * width + x + w - 1 : y * width + x;
      const v: Vehicle = { kind, colour: 0, dir, nose, locked: false };
      const grid = standing(
        lot,
        lot.vehicles.map((o) => o.nose),
      );
      if (cellsOf(lot, v, nose).some((c) => grid[c] !== -1)) continue;
      lot.vehicles.push(v);
      placed = true;
    }
    if (!placed) return null;
  }
  paint(lot, plan, rnd);
  return lot;
}

/** Gives each kind colours of its own, so that a colour always means one kind. */
function paint(lot: Lot, plan: Plan, rnd: () => number) {
  const kinds = [...new Set(lot.vehicles.map((v) => v.kind))];
  const of = new Map(kinds.map((k) => [k, 1]));
  const many = (k: Kind) => lot.vehicles.filter((v) => v.kind === k).length;
  for (let left = plan.colours - kinds.length; left > 0; left--) {
    const k = kinds.reduce((a, b) =>
      many(b) / (of.get(b) ?? 1) > many(a) / (of.get(a) ?? 1) ? b : a,
    );
    of.set(k, (of.get(k) ?? 1) + 1);
  }
  const names = [0, 1, 2, 3, 4, 5, 6].map((n) => [rnd(), n] as const);
  // The first colours are the easiest to tell apart.
  const palette = names.slice(0, plan.colours).sort((a, b) => a[0] - b[0]);
  let first = 0;
  for (const k of kinds) {
    const mine = palette.slice(first, first + (of.get(k) ?? 1));
    first += mine.length;
    let n = Math.floor(rnd() * mine.length);
    const list = lot.vehicles.filter((v) => v.kind === k);
    for (const v of list.sort(() => rnd() - 0.5)) v.colour = mine[n++ % mine.length]?.[1] ?? 0;
  }
}

/** Lets the customers come in an order that there is a way for. */
function invite(lot: Lot, plan: Plan, rnd: () => number): boolean {
  const free: Lot = { ...lot, bays: lot.vehicles.length, queue: [9] };
  let now: Parked = parkedAt(free);
  const order: number[] = [];
  for (let n = 0; n < 200 && order.length < lot.vehicles.length; n++) {
    const all = drives(free, now);
    if (!all.length) return false;
    const outs = all.filter((d) => d.out);
    const from = outs.length && rnd() < 0.8 ? outs : all;
    const made = from[Math.floor(rnd() * from.length)];
    if (!made) return false;
    if (made.out) order.push(made.vehicle);
    now = made.now;
  }
  if (order.length < lot.vehicles.length) return false;
  const waiting: number[] = [];
  const queue: number[] = [];
  const locked = new Set<number>();
  for (const v of order) {
    if (waiting.length >= lot.bays || rnd() < 0.25) {
      // Handed over at once, so it may have been chained.
      queue.push(v);
      if (locked.size < (plan.locked ?? 0)) locked.add(v);
    } else waiting.push(v);
    while (waiting.length && rnd() < 0.3)
      queue.push(waiting.splice(Math.floor(rnd() * waiting.length), 1)[0] as number);
  }
  queue.push(...waiting);
  if (locked.size < (plan.locked ?? 0)) return false;
  for (const v of locked) (lot.vehicles[v] as Vehicle).locked = true;
  lot.queue = queue.map((v) => lot.vehicles[v]?.colour ?? 0);
  return true;
}

/** How many of a hundred careless players get stuck: they serve whom they can and think little ahead. */
export function stuck(lot: Lot, rnd: () => number, players = PLAYERS): number {
  let lost = 0;
  for (let p = 0; p < players; p++) {
    let now = parkedAt(lot);
    const most = lot.vehicles.length * 3;
    let n = 0;
    for (; n < most && !emptied(lot, now); n++) {
      const all = drives(lot, now);
      if (!all.length) break;
      const weigh = all.map((d) => {
        if (d.handed.length) return 40;
        if (!d.out) return 1;
        const wait = lot.queue.indexOf(lot.vehicles[d.vehicle]?.colour ?? 0, now.served);
        return 12 / (wait - now.served + 0.5);
      });
      let at = rnd() * weigh.reduce((a, b) => a + b, 0);
      const i = weigh.findIndex((w) => {
        at -= w;
        return at < 0;
      });
      now = (all[Math.max(0, i)] as (typeof all)[number]).now;
    }
    if (!emptied(lot, now)) lost++;
  }
  return (lost / players) * 100;
}

function make(plan: Plan, rnd: () => number): { level: Level; text: string; note: string } | null {
  let best: { text: string; score: number; note: string } | null = null;
  for (let n = 0; n < TRIES; n++) {
    const lot = fill(plan, rnd);
    if (!lot || !invite(lot, plan, rnd)) continue;
    const count = lot.vehicles.length;
    const start = parkedAt(lot);
    // How much is in the way at first: a jam, not a row of open doors.
    const open = drives(lot, start).filter((d) => d.out).length;
    const rough = stuck(lot, rnd, 20);
    if (Math.abs(rough - plan.hard * 10) > 30) continue;
    const quick = solve(lot, start, { most: 20_000 });
    if (!quick.way) continue;
    const extra = quick.way.length - count;
    const lost = stuck(lot, rnd, 80);
    const need = plan.extra ?? 0;
    const score =
      -Math.abs(lost - plan.hard * 10) * 1.2 -
      Math.max(0, need - extra) * 14 -
      Math.max(0, extra - need - 3) * 6 -
      (open / count) * 45 +
      Math.min(3, extra) * 2 -
      runs(lot.queue) * 6;
    // What its kinds can do may add this much yet.
    if (best && score + 24 <= best.score) continue;
    // The longest chain there is a way with, not more than looks can follow.
    let found = null;
    let chain = Math.min(lot.bays + 1, 5);
    for (; chain > 1 && !found; chain--) {
      const s = solve(lot, start, { chain, most: 40_000 });
      if (s.way && s.way.length <= quick.way.length + 2) found = { chain, way: s.way };
    }
    if (!found) continue;
    const shown = tricks(lot, found.way);
    // Past the first place, a lot without a trick has nothing new to it.
    const whole = score + Math.min(4, shown) * 6 - (shown || plan.herd.m === count ? 0 : 40);
    if (best && whole <= best.score) continue;
    const text = writeLevel(lot, found.chain, found.way);
    const note = `tricks ${shown} stuck ${lost.toFixed(0)}% open ${open}/${count} par ${found.way.length} (+${found.way.length - count}) chain ${found.chain} looked ${quick.looked}`;
    best = { text, score: whole, note };
  }
  return best && { level: readLevel(best.text), text: best.text, note: best.note };
}

/** Moves of a way that only its kind can make: shoves, a cyclo backing up, a bicycle stepping aside, a chain opened. */
function tricks(lot: Lot, way: readonly Move[]): number {
  let now = parkedAt(lot);
  let seen = 0;
  for (const move of way) {
    const made = drive(lot, now, move);
    const v = lot.vehicles[move.vehicle];
    if (typeof made === 'string' || !v) break;
    if (made.shoved.length || (v.kind === 'lo' && move.dir !== v.dir) || v.locked) seen++;
    else if (v.kind === 'dap' && !made.out) seen++;
    now = made.now;
  }
  return seen;
}

/** How often the same colour comes twice running: such customers ask for no thought. */
const runs = (queue: number[]) => queue.filter((c, i) => i && c === queue[i - 1]).length;

if (process.argv[2]) {
  const id = process.argv[2];
  console.log(`  ${id}: [`);
  PLACES[id]?.forEach((plan, i) => {
    const rnd = random(id.charCodeAt(0) * 7919 + id.charCodeAt(1) * 104729 + i * 131);
    const made = make(plan, rnd);
    if (!made) throw new Error(`${id} ${i + 1}: no lot found`);
    console.error(`${id} ${i + 1}: ${made.note}`);
    console.log(`    '${made.text}',`);
  });
  console.log('  ],');
}
