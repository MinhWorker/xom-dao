/**
 * Prints the fields of the places it is given; `npm run levels -w @xomdao/game-trau-ve-chuong` runs it once for
 * each place, side by side, and keeps them in `server/game/data.ts`. For each level it draws fields at random,
 * searches all positions of the herd, puts the pens where the herd is after `par` swipes and keeps the field with
 * the most to it: collisions on the way, every obstacle needed, few ways to do it.
 */
import {
  DIRS,
  type Dir,
  explore,
  type Field,
  type Ground,
  herdOf,
  type Kind,
  penned,
  type Reached,
  swipe,
  wayTo,
} from '../server/game/herd.js';
import { writeLevel } from '../server/game/levels.js';

/** What the fields of one level are drawn from. */
interface Plan {
  size: [width: number, height: number];
  /** Kinds of the beasts: T, N (calf), L (stubborn). */
  herd: string;
  par: number;
  rice?: number;
  stumps?: number;
  ditch?: number;
  hay?: number;
  ducks?: number;
}

const PLACES: Record<string, Plan[]> = {
  lang: [
    { size: [4, 4], herd: 'T', par: 2 },
    { size: [5, 4], herd: 'T', par: 3, stumps: 2 },
    { size: [5, 5], herd: 'T', par: 5, stumps: 3, rice: 2 },
    { size: [4, 4], herd: 'TT', par: 3, stumps: 1 },
    { size: [5, 4], herd: 'TT', par: 5, stumps: 2 },
    { size: [5, 5], herd: 'TT', par: 6, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TT', par: 7, stumps: 3, rice: 2 },
    { size: [5, 4], herd: 'TTT', par: 5, stumps: 2 },
    { size: [5, 5], herd: 'TTT', par: 7, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTT', par: 8, stumps: 3, rice: 3 },
    { size: [6, 6], herd: 'TT', par: 10, stumps: 4, rice: 4 },
    { size: [6, 5], herd: 'TTT', par: 10, stumps: 3, rice: 4 },
  ],
  nghe: [
    { size: [4, 4], herd: 'N', par: 4, stumps: 2 },
    { size: [4, 4], herd: 'TN', par: 4, stumps: 1 },
    { size: [5, 4], herd: 'TN', par: 5, stumps: 1, rice: 1 },
    { size: [5, 4], herd: 'TN', par: 6, stumps: 2, rice: 1 },
    { size: [5, 5], herd: 'TN', par: 7, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TTN', par: 6, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TNN', par: 7, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TN', par: 9, stumps: 3, rice: 3 },
    { size: [6, 5], herd: 'TTN', par: 8, stumps: 2, rice: 3 },
    { size: [5, 5], herd: 'TNN', par: 9, stumps: 3, rice: 3 },
    { size: [6, 5], herd: 'TTN', par: 10, stumps: 3, rice: 3 },
    { size: [6, 6], herd: 'TTN', par: 11, stumps: 3, rice: 4 },
  ],
  rom: [
    { size: [5, 4], herd: 'T', par: 4, hay: 1, stumps: 1 },
    { size: [5, 4], herd: 'T', par: 5, hay: 2, rice: 1 },
    { size: [5, 4], herd: 'TT', par: 5, hay: 1, stumps: 1 },
    { size: [5, 5], herd: 'TT', par: 6, hay: 2, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TN', par: 7, hay: 2, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TT', par: 8, hay: 3, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TTT', par: 7, hay: 2, stumps: 1, rice: 3 },
    { size: [6, 5], herd: 'TT', par: 9, hay: 3, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTN', par: 8, hay: 2, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTT', par: 9, hay: 3, stumps: 2, rice: 3 },
    { size: [6, 6], herd: 'TTT', par: 10, hay: 3, stumps: 2, rice: 5 },
    { size: [6, 6], herd: 'TTN', par: 11, hay: 3, stumps: 2, rice: 5 },
  ],
  muong: [
    { size: [5, 4], herd: 'T', par: 4, ditch: 2, stumps: 1 },
    { size: [5, 5], herd: 'T', par: 6, ditch: 3, stumps: 1, rice: 2 },
    { size: [5, 4], herd: 'TT', par: 5, ditch: 2, stumps: 1 },
    { size: [5, 5], herd: 'TT', par: 7, ditch: 3, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TN', par: 7, ditch: 3, stumps: 1, rice: 2 },
    { size: [6, 5], herd: 'TT', par: 8, ditch: 3, hay: 1, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TTT', par: 7, ditch: 2, stumps: 1, rice: 2 },
    { size: [6, 5], herd: 'TTT', par: 8, ditch: 3, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTN', par: 9, ditch: 3, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTT', par: 9, ditch: 2, hay: 2, stumps: 1, rice: 3 },
    { size: [6, 6], herd: 'TTT', par: 11, ditch: 4, stumps: 2, rice: 5 },
    { size: [7, 5], herd: 'TTN', par: 11, ditch: 3, hay: 2, stumps: 2, rice: 4 },
  ],
  li: [
    { size: [5, 4], herd: 'TL', par: 3, stumps: 1 },
    { size: [5, 4], herd: 'TL', par: 5, stumps: 2 },
    { size: [5, 5], herd: 'TL', par: 7, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TLL', par: 6, stumps: 2, rice: 1 },
    { size: [5, 5], herd: 'TTL', par: 7, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TNL', par: 7, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TL', par: 9, ditch: 2, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TLL', par: 9, stumps: 2, rice: 2 },
    { size: [6, 5], herd: 'TTL', par: 9, hay: 2, stumps: 2, rice: 2 },
    { size: [6, 5], herd: 'TLL', par: 10, ditch: 2, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTL', par: 11, ditch: 2, stumps: 2, rice: 3 },
    { size: [6, 6], herd: 'TTLL', par: 11, stumps: 3, rice: 4 },
  ],
  vit: [
    { size: [5, 4], herd: 'T', par: 4, ducks: 1, stumps: 1 },
    { size: [5, 4], herd: 'T', par: 6, ducks: 2, stumps: 1 },
    { size: [5, 5], herd: 'TT', par: 6, ducks: 1, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TN', par: 7, ducks: 1, stumps: 2, rice: 2 },
    { size: [5, 5], herd: 'TT', par: 8, ducks: 2, stumps: 2, rice: 2 },
    { size: [6, 5], herd: 'TT', par: 9, ducks: 2, ditch: 2, stumps: 1, rice: 2 },
    { size: [5, 5], herd: 'TL', par: 8, ducks: 1, stumps: 2, rice: 2 },
    { size: [6, 5], herd: 'TTT', par: 9, ducks: 2, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TT', par: 10, ducks: 1, hay: 2, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTL', par: 10, ducks: 1, stumps: 2, rice: 3 },
    { size: [6, 5], herd: 'TTN', par: 9, ducks: 1, stumps: 2, rice: 4 },
    { size: [6, 5], herd: 'TTT', par: 11, ducks: 2, ditch: 2, stumps: 2, rice: 3 },
  ],
};

const KIND: Record<string, Kind> = { T: 'trau', N: 'nghe', L: 'li' };
/** How long fields are drawn for one level, by the positions looked at: never by the clock. */
const WORK = 1_100_000;
/** The most positions a level may have, so that a hint is found at once. */
const MOST = 12_000;

let looked = 0;
let seed = 1;
function random(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const below = (n: number) => Math.floor(random() * n);
const pick = <T>(list: readonly T[]) => list[below(list.length)] as T;

/** A field without pens: rice grows in from the corners, a ditch is a straight strip. */
function draw(plan: Plan): Field | null {
  const [width, height] = plan.size;
  const ground: Ground[] = new Array(width * height).fill('mud');
  const beside = (i: number) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    return [
      x > 0 ? i - 1 : -1,
      x < width - 1 ? i + 1 : -1,
      y > 0 ? i - width : -1,
      y < height - 1 ? i + width : -1,
    ].filter((n) => n >= 0);
  };
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  for (let n = 0; n < (plan.rice ?? 0); n++) {
    const more = ground.flatMap((g, i) => (g === 'rice' ? beside(i) : []));
    const rim = more.filter((i) => ground[i] === 'mud' && beside(i).length < 4);
    ground[rim.length && random() < 0.55 ? pick(rim) : pick(corners)] = 'rice';
  }
  if (plan.ditch) {
    const down = random() < 0.5;
    const x = below(down ? width : width - plan.ditch + 1);
    const y = below(down ? height - plan.ditch + 1 : height);
    for (let n = 0; n < plan.ditch; n++) {
      const i = (y + (down ? n : 0)) * width + x + (down ? 0 : n);
      if (i >= ground.length || ground[i] !== 'mud') return null;
      ground[i] = 'ditch';
    }
  }
  const free = () => ground.flatMap((g, i) => (g === 'mud' ? [i] : []));
  for (let n = 0; n < (plan.stumps ?? 0); n++) ground[pick(free())] = 'stump';
  const left = free();
  const take = () => left.splice(below(left.length), 1)[0] ?? -1;
  const beasts = [...plan.herd].map((k) => ({ kind: KIND[k] as Kind, from: take(), pen: -1 }));
  const hay = Array.from({ length: plan.hay ?? 0 }, take);
  const ducks = Array.from({ length: plan.ducks ?? 0 }, take).sort((a, b) => a - b);
  if ([...beasts.map((b) => b.from), ...hay, ...ducks].includes(-1)) return null;
  // All of the mud hangs together.
  const all = ground.flatMap((g, i) => (g === 'mud' || g === 'ditch' ? [i] : []));
  const found = new Set([all[0] as number]);
  for (const i of found)
    for (const n of beside(i)) if (ground[n] === 'mud' || ground[n] === 'ditch') found.add(n);
  return found.size === all.length ? { width, height, ground, beasts, ducks, hay } : null;
}

/** The fewest swipes, or -1. */
function parOf(field: Field): number {
  const reached = explore(field, herdOf(field), MOST, (h) => penned(field, h));
  const last = reached.at(-1) as Reached;
  return penned(field, last.herd) ? last.steps : -1;
}

interface Made {
  field: Field;
  way: Dir[];
  worth: number;
}

/** Whether a field stays as it is without the thing in one of its cells: then the thing is clutter. */
function clutter(field: Field, cell: number, par: number): boolean {
  const ground = field.ground.slice();
  if (ground[cell] !== 'mud') ground[cell] = 'mud';
  const without = (list: number[]) => list.filter((c) => c !== cell);
  return parOf({ ...field, ground, hay: without(field.hay), ducks: without(field.ducks) }) === par;
}

/** A level to a plan, if it is worth more than `least`. */
function make(plan: Plan, least: number): Made | null {
  const field = draw(plan);
  if (!field) return null;
  const start = herdOf(field);
  const reached = explore(field, start, MOST);
  looked += reached.length + 40;
  if (reached.length >= MOST) return null;
  const seen = new Set<string>();
  const ends: number[] = [];
  reached.forEach(({ herd, steps }, i) => {
    const key = herd.beasts.join();
    if (seen.has(key)) return;
    seen.add(key);
    if (steps !== plan.par) return;
    const fine = herd.beasts.every((c, b) => field.ground[c] === 'mud' && c !== start.beasts[b]);
    if (fine) ends.push(i);
  });
  if (!ends.length) return null;
  let best: Made | null = null;
  for (let n = 0; n < Math.min(6, ends.length); n++) {
    const end = ends.splice(below(ends.length), 1)[0] as number;
    const home = (reached[end] as Reached).herd.beasts;
    const now = { ...field, beasts: field.beasts.map((b, i) => ({ ...b, pen: home[i] ?? 0 })) };
    const way = wayTo(reached, end);
    const worth = rate(now, way, reached.length);
    if (!best || worth > best.worth) best = { field: now, way, worth };
  }
  if (!best || best.worth <= least) return null;
  // What stands on the field for nothing goes; hay, ducks and ditches have to matter.
  for (let cell = 0; cell < best.field.ground.length; cell++) {
    const ground = best.field.ground[cell];
    const thing = best.field.hay.includes(cell) || best.field.ducks.includes(cell);
    if (thing && clutter(best.field, cell, plan.par)) return null;
    if (ground !== 'stump' || !clutter(best.field, cell, plan.par)) continue;
    const without = best.field.ground.slice();
    without[cell] = 'mud';
    best.field = { ...best.field, ground: without };
    best.worth -= 0.5;
  }
  if (plan.ditch) {
    const ground = best.field.ground.map((g) => (g === 'ditch' ? 'mud' : g));
    if (parOf({ ...best.field, ground }) === plan.par) return null;
  }
  const again = explore(best.field, start, MOST, (h) => penned((best as Made).field, h));
  const way = wayTo(again, again.length - 1);
  return way.length === plan.par ? { ...best, way } : null;
}

/** How much there is to a way home: things run into, ways that differ, and beasts that wait in their pens. */
function rate(field: Field, way: readonly Dir[], positions: number): number {
  let herd = herdOf(field);
  let bumps = 0;
  let used = 0;
  let left = 0;
  let round = 0;
  way.forEach((dir, n) => {
    const made = swipe(field, herd, dir);
    for (const [i, slide] of made.beasts.entries()) {
      const ran = slide.from !== slide.to;
      if (ran && (slide.stop === 'beast' || slide.stop === 'duck')) bumps++;
      if (ran && (slide.stop === 'ditch' || slide.stop === 'hay')) used++;
      // One that was home has to go out again.
      if (ran && slide.from === field.beasts[i]?.pen) left++;
    }
    if (n > 1 && dir === way[n - 2] && way[n - 1] === way[n - 3]) bumps -= 0.7;
    // Going round and round is what everyone tries first.
    const turn = (at: number) =>
      (DIRS.indexOf(way[at] as Dir) - DIRS.indexOf(way[at - 1] as Dir) + 4) % 4;
    round = n > 1 && turn(n) % 2 === 1 && turn(n) === turn(n - 1) ? round + 1 : 0;
    if (round > 2) bumps -= 1.6;
    herd = made.herd;
  });
  const still = field.beasts.some((b, i) => b.kind !== 'li' && b.from === herd.beasts[i]);
  if (still) return 0;
  return 1 + bumps + used * 0.8 + left * 0.8 + new Set(way).size * 0.5 + Math.log2(positions) * 0.5;
}

function makePlace(id: string): string[] {
  const used = new Set<string>();
  return (PLACES[id] ?? []).map((plan, n) => {
    seed = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 77 + n * 1013);
    let best: Made | null = null;
    let good = 0;
    let tries = 0;
    looked = 0;
    for (; looked < WORK || (!best && looked < WORK * 6); tries++) {
      const made = make(plan, best?.worth ?? 0);
      if (!made || made.worth <= (best?.worth ?? 0)) continue;
      good++;
      best = made;
    }
    if (!best) throw new Error(`${id} ${n + 1}: nothing found`);
    const written = writeLevel(best.field, best.way);
    if (used.has(written)) throw new Error(`${id} ${n + 1}: twice the same`);
    used.add(written);
    console.error(
      `${id} ${n + 1}: ${written}  worth ${best.worth.toFixed(1)}, ${good} better of ${tries}, ${explore(best.field, herdOf(best.field), MOST).length} positions`,
    );
    return written;
  });
}

for (const id of process.argv.slice(2)) console.log(`${id}: ${JSON.stringify(makePlace(id))},`);
