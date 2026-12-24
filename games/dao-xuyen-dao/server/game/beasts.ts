/**
 * What lives in the ground, a kind in each layer. A beast burrows from ore to ore and eats them, bites
 * into the bag of a digger it touches, and is off through the side of the world once it is full. Whoever
 * strikes it down gets back all it has eaten, and more.
 */
import { pick, random, randomInt } from '@xomdao/solo';
import { addOil, stow } from './bag.js';
import { BEASTS, K, type Species, TROPHIES } from './content.js';
import { hardness, streakPay, worth } from './economy.js';
import { at, bottom, kindAt, xOf, yOf } from './ground.js';
import type { Beast, Dive, Emit, State } from './model.js';
import { BEAST, WIDTH } from './tuning.js';

const FOOD: ReadonlySet<number> = new Set([K.oreA, K.oreB, K.gold, K.cyan, K.pink, K.lime]);
const CRYSTAL: ReadonlySet<number> = new Set([K.cyan, K.pink, K.lime]);
const WAYS = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
] as const;

export const speciesOf = (beast: Beast): Species => BEASTS[beast.kind] as Species;
export const isFull = (beast: Beast) => beast.ate >= speciesOf(beast).belly;
export const beastHp = (state: State, beast: Beast) =>
  hardness(state, beast.kind, K.soil) * speciesOf(beast).hp;

/** The beast whose head or body lies in a cell. */
export function beastAt(dive: Dive, x: number, y: number): Beast | undefined {
  if (!dive.beasts.length || x < 0 || x >= WIDTH) return undefined;
  const cell = at(dive, x, y);
  return dive.beasts.find((b) => (b.x === x && b.y === y) || b.body.includes(cell));
}

/** Puts the beasts of a layer just laid in burrows of their own, not where the digger comes in. */
export function settle(state: State, dive: Dive, layer: number, top: number, rows: number) {
  const species = BEASTS[layer];
  if (!species) return;
  const whole = Math.floor(species.count);
  const count = whole + (random(state) < species.count - whole ? 1 : 0);
  let room: [number, number] | null = null;
  for (let i = 0; i < count; i++) {
    // A pack lives together.
    if (!room || species.nature !== 'thief') room = burrow(state, dive, top + 3, top + rows - 3);
    if (!room) return;
    const [x, y] = room;
    dive.cells[at(dive, x, y)] = K.open;
    dive.beasts.push({
      ...{ kind: layer, x, y, fx: x, fy: y, go: 1, swing: 0, hurt: 0, aim: -1, ate: 0 },
      ...{ belly: 0, scared: 0, ball: 0, rest: 0, chew: 0, body: [] },
    });
  }
}

function burrow(state: State, dive: Dive, from: number, to: number): [number, number] | null {
  for (let tries = 0; tries < 20; tries++) {
    const x = 1 + randomInt(state, WIDTH - 2);
    const y = from + randomInt(state, to - from);
    if (kindAt(dive, x, y) === K.soil) return [x, y];
  }
  return null;
}

/** Whether a beast can go into a cell: through soil and what is loose, round all else. */
function passes(dive: Dive, beast: Beast, x: number, y: number): boolean {
  const kind = kindAt(dive, x, y);
  if (kind === K.lava) return speciesOf(beast).nature === 'fiery';
  if (kind !== K.open && kind !== K.soil && kind !== K.sand) return false;
  if (dive.digger.x === x && dive.digger.y === y) return false;
  return !dive.beasts.some((b) => b !== beast && b.x === x && b.y === y);
}

const far = (ax: number, ay: number, bx: number, by: number) =>
  Math.abs(ax - bx) + Math.abs(ay - by);

/** The nearest ore no other beast is after, or somewhere to stroll to. */
function smell(state: State, dive: Dive, beast: Beast): number {
  let best = -1;
  let near = BEAST.smells + 1;
  for (let dy = -BEAST.smells; dy <= BEAST.smells; dy++)
    for (let dx = -BEAST.smells; dx <= BEAST.smells; dx++) {
      const away = Math.abs(dx) + Math.abs(dy);
      if (away >= near || !FOOD.has(kindAt(dive, beast.x + dx, beast.y + dy) ?? 0)) continue;
      const cell = at(dive, beast.x + dx, beast.y + dy);
      if (dive.beasts.some((b) => b !== beast && b.aim === cell)) continue;
      best = cell;
      near = away;
    }
  if (best >= 0) return best;
  const x = Math.max(0, Math.min(WIDTH - 1, beast.x + randomInt(state, 9) - 4));
  const y = Math.max(dive.top + 1, Math.min(bottom(dive) - 1, beast.y + randomInt(state, 7) - 3));
  return at(dive, x, y);
}

/** Takes a step: towards a place, or away from it when `sign` is -1. */
function go(state: State, dive: Dive, beast: Beast, gx: number, gy: number, sign: 1 | -1) {
  let best: readonly [number, number] | null = null;
  let value = Number.NEGATIVE_INFINITY;
  for (const [dx, dy] of WAYS) {
    const [x, y] = [beast.x + dx, beast.y + dy];
    if (!passes(dive, beast, x, y)) continue;
    const back = x === beast.fx && y === beast.fy ? 0.9 : 0;
    const slow = kindAt(dive, x, y) === K.open ? 0 : 0.3;
    const worthIt = -sign * far(x, y, gx, gy) - back - slow + random(state) * 0.9;
    if (worthIt > value) {
      value = worthIt;
      best = [x, y];
    }
  }
  if (!best) return;
  const { nature, length } = speciesOf(beast);
  const [x, y] = best;
  const cell = at(dive, x, y);
  const left = at(dive, beast.x, beast.y);
  if (length > 1) beast.body = [left, ...beast.body].slice(0, length - 1);
  if (nature === 'fiery' && dive.cells[left] === K.open && random(state) < BEAST.trail)
    dive.cells[left] = K.lava;
  beast.slow = kindAt(dive, x, y) !== K.open && kindAt(dive, x, y) !== K.lava;
  if (dive.cells[cell] !== K.lava) dive.cells[cell] = K.open;
  delete dive.hurt[cell];
  beast.fx = beast.x;
  beast.fy = beast.y;
  beast.x = x;
  beast.y = y;
  beast.go = 0;
}

function bite(dive: Dive, beast: Beast, emit: Emit) {
  const thief = speciesOf(beast).nature === 'thief';
  const cash = dive.cash * (thief ? BEAST.steals : BEAST.bites);
  beast.rest = BEAST.rest;
  beast.scared = thief ? BEAST.rest : 40;
  beast.belly += cash;
  beast.ate++;
  stow(dive, beast.kind, K.beast, 0, -cash);
  emit({ kind: 'bite', x: dive.digger.x, y: dive.digger.y, beast: beast.kind, cash });
}

function eat(state: State, dive: Dive, beast: Beast, emit: Emit) {
  const what = dive.cells[beast.aim] ?? 0;
  if (!FOOD.has(what)) return;
  const [x, y] = [xOf(beast.aim), yOf(dive, beast.aim)];
  beast.belly += worth(state, beast.kind, what) * BEAST.fattens;
  beast.ate++;
  dive.cells[beast.aim] = K.open;
  delete dive.hurt[beast.aim];
  beast.aim = -1;
  emit({ kind: 'ate', x, y, what, beast: beast.kind, full: isFull(beast) });
}

/** One beast's tick; `false` once it has left with what it ate. */
function move(state: State, dive: Dive, beast: Beast, emit: Emit): boolean {
  const { digger } = dive;
  const { nature, walk, burrow: slow, chew } = speciesOf(beast);
  if (beast.rest > 0) beast.rest--;
  if (beast.scared > 0) beast.scared--;
  if (beast.ball > 0) {
    if (--beast.ball === 0) beast.scared = BEAST.unrolled;
    return true;
  }
  if (beast.swing > 0) {
    beast.swing--;
    return true;
  }
  if (beast.go < 1) {
    beast.go = Math.min(1, beast.go + (beast.slow ? slow : walk) * (beast.scared > 0 ? 1.3 : 1));
    return true;
  }
  const near = far(beast.x, beast.y, digger.x, digger.y);
  if (near === 1 && !beast.rest && !beast.scared && dive.cash > 0) {
    bite(dive, beast, emit);
    return true;
  }
  if (nature === 'runner' && near <= 3) beast.scared = Math.max(beast.scared, 30);
  if (beast.scared > 0) {
    beast.chew = 0;
    beast.aim = -1;
    go(state, dive, beast, digger.x, digger.y, -1);
    return true;
  }
  if (isFull(beast)) {
    const side = beast.x * 2 < WIDTH ? 0 : WIDTH - 1;
    if (beast.x === side) {
      emit({ kind: 'gone', x: beast.x, y: beast.y, beast: beast.kind, cash: beast.belly });
      return false;
    }
    go(state, dive, beast, side, beast.y, 1);
    return true;
  }
  if (nature === 'thief' && dive.cash > 0 && !beast.rest && near <= BEAST.sees) {
    beast.aim = -1;
    go(state, dive, beast, digger.x, digger.y, 1);
    return true;
  }
  if (beast.chew > 0) {
    if (--beast.chew === 0) eat(state, dive, beast, emit);
    return true;
  }
  const [gx, gy] = [xOf(beast.aim), yOf(dive, beast.aim)];
  const food = beast.aim >= 0 && FOOD.has(dive.cells[beast.aim] ?? 0);
  if (food && far(beast.x, beast.y, gx, gy) === 1) {
    beast.chew = chew;
    return true;
  }
  // What it cannot get at it forgets after a while.
  if (beast.aim < 0 || dive.time % 240 === 0 || (beast.x === gx && beast.y === gy))
    beast.aim = smell(state, dive, beast);
  go(state, dive, beast, xOf(beast.aim), yOf(dive, beast.aim), 1);
  return true;
}

/** All beasts near the digger go on; the others sleep, and those left far above are forgotten. */
export function moveBeasts(state: State, dive: Dive, emit: Emit) {
  if (!dive.beasts.length || !(dive.way || dive.strikes)) return;
  const { y } = dive.digger;
  dive.beasts = dive.beasts.filter(
    (beast) =>
      beast.y > y - BEAST.forgets &&
      (Math.abs(beast.y - y) > BEAST.wakes || move(state, dive, beast, emit)),
  );
}

/** Harms a beast; `amount` in strikes' worth of strength. */
export function hurtBeast(
  state: State,
  dive: Dive,
  beast: Beast,
  amount: number,
  by: 'hand' | 'mole' | 'blast',
  emit: Emit,
) {
  const { nature } = speciesOf(beast);
  const { x, y } = beast;
  const clang = beast.ball > 0 && by !== 'blast';
  beast.hurt += amount * (clang ? BEAST.armour : 1);
  if (beast.hurt >= beastHp(state, beast)) return slay(state, dive, beast, emit);
  beast.chew = 0;
  beast.swing = BEAST.stun;
  if (nature === 'ball') {
    if (!beast.ball && !beast.scared) beast.ball = BEAST.rolled;
  } else if (nature !== 'long') beast.scared = Math.max(beast.scared, BEAST.flight);
  emit({ kind: 'hurt', x, y, beast: beast.kind, clang });
}

function slay(state: State, dive: Dive, beast: Beast, emit: Emit) {
  const { kind, x, y } = beast;
  const { nature, bounty } = speciesOf(beast);
  dive.beasts = dive.beasts.filter((b) => b !== beast);
  const cash = beast.belly + worth(state, kind, K.oreB) * bounty * streakPay(dive.streak);
  stow(dive, kind, K.beast, 1, cash);
  const slain = (state.slain[kind] ?? 0) + 1;
  state.slain[kind] = slain;
  emit({ kind: 'slain', x, y, beast: kind, cash, star: TROPHIES.indexOf(slain) + 1 });
  if (nature === 'fiery') {
    addOil(dive, BEAST.ember);
    emit({ kind: 'oil', x, y, seconds: BEAST.ember / 60 });
  }
  if (nature !== 'spiky') return;
  // Its quills fly out, and break the crystals they reach.
  const near: number[] = [];
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++)
      if (CRYSTAL.has(kindAt(dive, x + dx, y + dy) ?? 0)) near.push(at(dive, x + dx, y + dy));
  const to: [number, number][] = [];
  while (near.length && to.length < 5) {
    const cell = pick(state, near);
    near.splice(near.indexOf(cell), 1);
    to.push([xOf(cell), yOf(dive, cell)]);
    if (!dive.fuses.some((f) => f.at === cell))
      dive.fuses.push({ at: cell, left: 4, what: 'shatter', n: 1 });
  }
  if (to.length) emit({ kind: 'bolt', x, y, to });
}
