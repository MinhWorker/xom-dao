/** Lays the ground of a dive, a whole layer at a time as the digger nears it. */
import { pick, random, randomInt } from '@xomdao/solo';
import { K, LAYERS, RELICS_EACH } from './content.js';
import { artifact, coreHp, HEART, hardness, island, layerAt, ROWS, TOPS } from './economy.js';
import type { Dive, State } from './model.js';
import { MIDDLE, RELIC, WIDTH } from './tuning.js';

export const at = (dive: Dive, x: number, y: number) => (y - dive.top) * WIDTH + x;
export const xOf = (cell: number) => cell % WIDTH;
export const yOf = (dive: Dive, cell: number) => dive.top + Math.floor(cell / WIDTH);
export const bottom = (dive: Dive) => dive.top + dive.cells.length / WIDTH;

/** What a cell holds; the world's sides and what is not laid yet are `null`. */
export function kindAt(dive: Dive, x: number, y: number): number | null {
  if (x < 0 || x >= WIDTH || y < dive.top) return null;
  return dive.cells[at(dive, x, y)] ?? null;
}

const NEXT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The room a dive begins in: the surface, or the station cut through the layer above. */
export function openRoom(from: number): { top: number; cells: number[] } {
  if (from === 0) return { top: -1, cells: Array(WIDTH).fill(K.open) };
  const cells: number[] = [];
  for (let row = 0; row < 3; row++)
    for (let x = 0; x < WIDTH; x++)
      cells.push(Math.abs(x - MIDDLE) <= 1 ? K.open : row === 2 ? K.seam : K.soil);
  return { top: (TOPS[from] ?? 0) - 3, cells };
}

/** Lays the next layer under what is there. */
export function layLayer(state: State, dive: Dive) {
  const first = bottom(dive);
  if (first >= ROWS) return;
  const layer = layerAt(first);
  const rows = LAYERS[layer]?.rows ?? 0;
  const base = dive.cells.length;
  for (let i = 0; i < rows * WIDTH; i++) dive.cells.push(K.soil);
  const here = island(state).id;

  const get = (x: number, row: number) =>
    x < 0 || x >= WIDTH || row < 0 || row >= rows ? null : dive.cells[base + row * WIDTH + x];
  const set = (x: number, row: number, kind: number) => {
    if (get(x, row) !== null) dive.cells[base + row * WIDTH + x] = kind;
  };
  /** A patch of `size` cells grown from a cell of soil. */
  const patch = (kind: number, size: number, from = 1, to = rows - 2, over: number = K.soil) => {
    let x = randomInt(state, WIDTH);
    let row = from + randomInt(state, Math.max(1, to - from + 1));
    for (let i = 0, tries = 0; i < size && tries < size * 6; tries++) {
      if (get(x, row) === over) {
        set(x, row, kind);
        i++;
      }
      const [dx, dy] = pick(state, NEXT);
      if (get(x + dx, row + dy) !== null) {
        x += dx;
        row += dy;
      }
    }
  };
  const many = (n: number, lay: (i: number) => void) => {
    const whole = Math.floor(n) + (random(state) < n % 1 ? 1 : 0);
    for (let i = 0; i < whole; i++) lay(i);
  };

  if (layer === LAYERS.length - 1) {
    layCore(state, get, set, rows);
    many(6, () => patch(K.oreA, 3, 0, rows - 1));
    many(4, () => patch(K.oreB, 2, 0, rows - 1));
    many(4, () => patch(K.lava, 2, 9, rows - 1));
    return;
  }

  if (layer === 1) many(9, () => patch(K.sand, 9, 0));
  if (here === 'cat' && layer !== 1) many(5, () => patch(K.sand, 6));
  if (layer === 2) many(4, () => hollow(state, get, set, rows));
  if (layer === 4) many(3, (i) => house(state, set, 1 + i * 6));
  many(5, () => patch(K.rock, 1 + randomInt(state, 4)));
  if (layer === 3) many(6, () => patch(K.gas, 2 + randomInt(state, 4)));
  if (layer === 5)
    many(11, () => patch(pick(state, [K.cyan, K.pink, K.lime]), 4 + randomInt(state, 5)));
  if (layer === 6) many(7, () => patch(K.lava, 2 + randomInt(state, 4)));

  const rich = (1 + 0.4 * artifact(state, 'mat')) * (here === 'hoa' ? 1.5 : 1);
  many(7 * rich, () => patch(K.oreA, 2 + randomInt(state, 3)));
  many(3 * rich, () => patch(K.oreB, 1 + randomInt(state, 2), Math.floor(rows / 3)));
  many(3, (i) => patch(K.oil, 1, 2 + i * 5, 5 + i * 5));
  many(here === 'cuop' ? 3 : 0.9, () => patch(K.chest, 1, 3));
  many(here === 'phao' ? 7 : 1.2, () => patch(K.barrel, 1, 2));
  if (layer === 0) many(4, () => patch(K.pot, 1, 1));
  if (layer === 4) many(3, () => patch(K.pot, 1, 1));
  const egg = artifact(state, 'trung');
  if (egg) many(rows * WIDTH * (0.01 + 0.02 * egg), () => patch(K.gold, 1));
  const missing = Array.from({ length: RELICS_EACH }, (_, i) => layer * RELICS_EACH + i).some(
    (id) => !state.relics.includes(id) && !dive.relics.includes(id),
  );
  if (missing && random(state) < RELIC.chance) patch(K.relic, 1, Math.floor(rows / 3));

  for (let x = 0; x < WIDTH; x++) set(x, rows - 1, K.seam);
  set(randomInt(state, MIDDLE), rows - 1, K.weak);
  set(MIDDLE + 1 + randomInt(state, MIDDLE), rows - 1, K.weak);
}

type Get = (x: number, row: number) => number | null | undefined;
type Put = (x: number, row: number, kind: number) => void;

/** A cave in the limestone, with something shining on its floor. */
function hollow(state: State, get: Get, set: Put, rows: number) {
  const cx = 2 + randomInt(state, WIDTH - 4);
  const cy = 3 + randomInt(state, rows - 7);
  const wide = 1.6 + random(state) * 1.3;
  for (let row = cy - 1; row <= cy + 1; row++)
    for (let x = cx - 3; x <= cx + 3; x++) {
      const dx = (x - cx) / wide;
      const dy = (row - cy) / 1.3;
      if (dx * dx + dy * dy <= 1 && get(x, row) !== null) set(x, row, K.open);
    }
  set(cx, cy + 2, K.oreB);
  set(cx + (random(state) < 0.5 ? 1 : -1), cy + 2, K.oreA);
}

/** A house of the buried city: brick around a room with its goods still in it. */
function house(state: State, set: Put, row: number) {
  const left = 1 + randomInt(state, WIDTH - 7);
  const top = row + randomInt(state, 2);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 5; x++) {
      const wall = y === 0 || y === 3 || x === 0 || x === 4;
      set(left + x, top + y, wall ? K.brick : K.open);
    }
  set(left + 1, top + 2, pick(state, [K.pot, K.oreB]));
  set(left + 2, top + 2, random(state) < 0.45 ? K.chest : K.gold);
  set(left + 3, top + 2, pick(state, [K.pot, K.oreA]));
}

/** The core, hanging in its chamber. */
function layCore(state: State, get: Get, set: Put, rows: number) {
  const heart = HEART - (ROWS - rows);
  for (let row = 0; row < rows; row++)
    for (let x = 0; x < WIDTH; x++) {
      const dx = (x - MIDDLE) / 5.6;
      const dy = (row - heart) / 4.7;
      if (dx * dx + dy * dy < 1 && get(x, row) !== null) set(x, row, K.open);
      if (Math.abs(x - MIDDLE) <= 2 && Math.abs(row - heart) <= 2) set(x, row, K.core);
    }
  if (state.core >= coreHp(state)) state.core = 0;
  for (const x of [0, WIDTH - 1]) set(x, heart, K.oil);
}

export const cellHp = (state: State, y: number, kind: number) => hardness(state, layerAt(y), kind);
