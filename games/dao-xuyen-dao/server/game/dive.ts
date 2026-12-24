/** A tick of a dive: the digger, its strikes, what goes off, what runs down, and the moles. */
import { pick, random, randomInt } from '@xomdao/solo';
import { addOil, earn } from './bag.js';
import { beastAt, hurtBeast, moveBeasts, settle, speciesOf } from './beasts.js';
import { BOONS, K, LAYERS, RELICS_EACH, TOOLS, toolOf } from './content.js';
import {
  artifact,
  bombPower,
  bombRadius,
  bombsOf,
  coreHp,
  critChance,
  lampOf,
  layerAt,
  molesOf,
  power,
  streakPay,
  streakTop,
  swing,
  TOPS,
} from './economy.js';
import { at, bottom, cellHp, kindAt, layLayer, openRoom, xOf, yOf } from './ground.js';
import { type Dive, type Emit, type Mole, type State, WAYS } from './model.js';
import { BOMB, DIG, LAMP, MIDDLE, MOLE, STREAK, WIDTH } from './tuning.js';

/** The ground is laid this many rows ahead of the digger. */
const AHEAD = 16;
export function openDive(state: State, from: number): Dive {
  const lamp = lampOf(state);
  const y = from === 0 ? -1 : (TOPS[from] ?? 0) - 1;
  const digger = { x: MIDDLE, y, fx: MIDDLE, fy: y, go: 1, swing: 0 };
  const dive: Dive = {
    from,
    ...openRoom(from),
    hurt: {},
    digger,
    way: 0,
    face: [0, 1],
    moles: Array.from({ length: molesOf(state) }, (_, i) => ({
      ...digger,
      x: MIDDLE + (i % 3) - 1,
      fx: MIDDLE + (i % 3) - 1,
      aim: -1,
    })),
    beasts: [],
    lamp,
    full: lamp,
    bombs: bombsOf(state),
    fuses: [],
    streak: 0,
    hot: 0,
    broken: 0,
    strikes: 0,
    dash: 0,
    straight: 0,
    turns: 0,
    sand: 0,
    skewer: 0,
    cash: 0,
    haul: {},
    deepest: y,
    relics: [],
    time: 0,
  };
  while (bottom(dive) < y + AHEAD) {
    const before = dive.cells.length;
    layNext(state, dive);
    if (dive.cells.length === before) break;
  }
  return dive;
}

/** Lays the next layer, with what lives in it. */
function layNext(state: State, dive: Dive) {
  const top = bottom(dive);
  layLayer(state, dive);
  if (bottom(dive) > top) settle(state, dive, layerAt(top), top, bottom(dive) - top);
}

export function throwBomb(dive: Dive, emit: Emit) {
  if (dive.bombs <= 0) return emit({ kind: 'no' });
  const { x, y } = dive.digger;
  dive.bombs--;
  dive.fuses.push({ at: at(dive, x, y), left: BOMB.fuse, what: 'bomb', n: 0 });
  emit({ kind: 'fuse', x, y });
}

type By = 'hand' | 'mole' | 'blast';

/** Harms a cell; `amount` in strikes' worth of strength. */
function hit(state: State, dive: Dive, x: number, y: number, amount: number, by: By, emit: Emit) {
  const beast = beastAt(dive, x, y);
  if (beast) hurtBeast(state, dive, beast, amount, by, emit);
  const kind = kindAt(dive, x, y);
  if (!kind || kind === K.lava) return;
  if (kind === K.core) return hitCore(state, x, y, amount, emit);
  const cell = at(dive, x, y);
  const hurt = (dive.hurt[cell] ?? 0) + amount;
  if (hurt < cellHp(state, y, kind)) dive.hurt[cell] = hurt;
  else shatter(state, dive, x, y, by, 0, emit);
}

function hitCore(state: State, x: number, y: number, amount: number, emit: Emit) {
  const dive = state.dive;
  const hp = coreHp(state);
  if (!dive || state.core >= hp) return;
  const tenth = Math.floor((state.core / hp) * 10);
  state.core = Math.min(hp, state.core + amount);
  const spill = Math.floor((state.core / hp) * 10) > tenth;
  if (spill) earn(state, dive, LAYERS.length - 1, K.oreB, 4 * streakPay(dive.streak));
  emit({ kind: 'core', x, y, left: 1 - state.core / hp, spill });
}

const CRYSTAL: readonly number[] = [K.cyan, K.pink, K.lime];
const SIDES = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
] as const;

/** Breaks a cell open: pays for it, and does what it does. */
function shatter(state: State, dive: Dive, x: number, y: number, by: By, n: number, emit: Emit) {
  const cell = at(dive, x, y);
  const kind = dive.cells[cell] ?? 0;
  if (!kind) return;
  dive.cells[cell] = K.open;
  delete dive.hurt[cell];
  const layer = layerAt(y);
  dive.broken++;
  if (by !== 'mole') {
    dive.streak = Math.min(streakTop(state), dive.streak + 1);
    dive.hot = STREAK.window;
  }
  const crystal = CRYSTAL.includes(kind);
  const pay = streakPay(dive.streak) * (crystal ? 1 + 0.25 * n : 1);
  const cash = earn(state, dive, layer, kind, pay);
  if (crystal && n > 0) emit({ kind: 'shatter', x, y, what: kind, n });
  emit({ kind: 'broke', x, y, what: kind, cash, by });
  hourglass(state, dive, x, y, emit);

  if (crystal) {
    for (const [dx, dy] of SIDES) {
      const next = at(dive, x + dx, y + dy);
      if (kindAt(dive, x + dx, y + dy) !== kind || dive.fuses.some((f) => f.at === next)) continue;
      dive.fuses.push({ at: next, left: 4, what: 'shatter', n: n + 1 });
    }
  } else if (kind === K.oil) {
    addOil(dive, LAMP.oil);
    emit({ kind: 'oil', x, y, seconds: LAMP.oil / 60 });
  } else if (kind === K.barrel || kind === K.gas) {
    const what = kind === K.gas ? 'gas' : 'barrel';
    dive.fuses.push({ at: cell, left: BOMB.chain, what, n: 0 });
  } else if (kind === K.chest) openChest(state, dive, x, y, emit);
  else if (kind === K.relic) digRelic(state, dive, x, y, layer, emit);
  else if (kind === K.oreA || kind === K.oreB) {
    const nuts = artifact(state, 'mit');
    if (nuts && random(state) < 0.05 + 0.1 * nuts)
      dive.fuses.push({ at: cell, left: BOMB.chain, what: 'barrel', n: 0 });
  } else if (kind === K.soil && layer === 2) {
    // Limestone is brittle: a break runs on into what is next to it.
    for (const [dx, dy] of SIDES)
      if (kindAt(dive, x + dx, y + dy) === K.soil)
        hit(state, dive, x + dx, y + dy, cellHp(state, y, K.soil) * 0.36, by, emit);
  }
}

function hourglass(state: State, dive: Dive, x: number, y: number, emit: Emit) {
  const level = artifact(state, 'cat');
  if (!level) return;
  dive.sand++;
  if (dive.sand < 25 + 5 * dive.turns) return;
  dive.sand = 0;
  dive.turns++;
  const seconds = 0.5 + 0.5 * level;
  addOil(dive, seconds * 60);
  emit({ kind: 'oil', x, y, seconds });
}

function openChest(state: State, dive: Dive, x: number, y: number, emit: Emit) {
  const boon = pick(state, BOONS);
  if (boon === 'xien') dive.skewer = 8 * 60;
  else if (boon === 'phao') dive.bombs += 2;
  else if (boon === 'dau') addOil(dive, 8 * 60);
  else for (let i = 0; i < 6; i++) earn(state, dive, layerAt(y), K.gold, streakPay(dive.streak));
  emit({ kind: 'boon', x, y, boon });
}

function digRelic(state: State, dive: Dive, x: number, y: number, layer: number, emit: Emit) {
  const left = Array.from({ length: RELICS_EACH }, (_, i) => layer * RELICS_EACH + i).filter(
    (id) => !state.relics.includes(id) && !dive.relics.includes(id),
  );
  if (!left.length) return;
  const relic = pick(state, left);
  dive.relics.push(relic);
  emit({ kind: 'relic', x, y, relic });
}

/** Every cell within `r` of a point, nearest ones first is not needed: all are hit alike. */
function around(x: number, y: number, r: number, reach: (x: number, y: number) => void) {
  const n = Math.floor(r);
  for (let dy = -n; dy <= n; dy++)
    for (let dx = -n; dx <= n; dx++) if (dx * dx + dy * dy <= r * r) reach(x + dx, y + dy);
}

function goOff(state: State, dive: Dive, emit: Emit) {
  for (const fuse of dive.fuses) fuse.left--;
  const due = dive.fuses.filter((f) => f.left <= 0);
  if (!due.length) return;
  dive.fuses = dive.fuses.filter((f) => f.left > 0);
  for (const { at: cell, what, n } of due) {
    const x = xOf(cell);
    const y = yOf(dive, cell);
    if (what === 'shatter') {
      if (CRYSTAL.includes(dive.cells[cell] ?? 0)) shatter(state, dive, x, y, 'blast', n, emit);
      continue;
    }
    const r =
      what === 'bomb' ? bombRadius(state) : what === 'gas' ? BOMB.gasRadius : BOMB.barrelRadius;
    emit({ kind: 'boom', x, y, r, what });
    around(x, y, r, (cx, cy) => {
      const amount =
        what === 'bomb' ? bombPower(state) : cellHp(state, Math.max(0, cy), K.soil) * BOMB.barrel;
      hit(state, dive, cx, cy, amount, 'blast', emit);
      if (what === 'bomb' && kindAt(dive, cx, cy) === K.lava) dive.cells[at(dive, cx, cy)] = K.rock;
    });
  }
}

/** Sand drops into what is open under it; lava runs down, and aside where it cannot. */
function flow(state: State, dive: Dive, emit: Emit) {
  const sand = dive.time % 8 === 0;
  const lava = dive.time % 20 === 0;
  if (!sand && !lava) return;
  const { digger } = dive;
  const last = Math.min(bottom(dive) - 2, digger.y + AHEAD);
  for (let y = last; y >= Math.max(dive.top, digger.y - 12); y--)
    for (let x = 0; x < WIDTH; x++) {
      const kind = kindAt(dive, x, y);
      if (!(sand && kind === K.sand) && !(lava && kind === K.lava)) continue;
      const aside = random(state) < 0.5 ? 1 : -1;
      const ways =
        kind === K.sand
          ? [[0, 1]]
          : [
              [0, 1],
              [aside, 0],
              [-aside, 0],
            ];
      for (const [dx = 0, dy = 0] of ways) {
        if (kindAt(dive, x + dx, y + dy) !== K.open) continue;
        const from = at(dive, x, y);
        if (digger.x === x + dx && digger.y === y + dy) {
          if (kind === K.sand) continue;
          dive.cells[from] = K.open;
          burn(state, dive, digger.x, digger.y, emit);
          break;
        }
        const beast = beastAt(dive, x + dx, y + dy);
        if (beast && (kind === K.sand || speciesOf(beast).nature !== 'fiery')) {
          dive.cells[from] = K.open;
          hurtBeast(state, dive, beast, cellHp(state, y, K.soil) * 0.8, 'blast', emit);
          break;
        }
        // What only lies beside an opening stays, or pools would never come to rest.
        if (dy === 0 && kindAt(dive, x + dx, y + 1) !== K.open) continue;
        dive.cells[from] = K.open;
        delete dive.hurt[from];
        dive.cells[at(dive, x + dx, y + dy)] = kind;
        break;
      }
    }
}

function burn(state: State, dive: Dive, x: number, y: number, emit: Emit) {
  const feather = artifact(state, 'lua');
  if (feather) addOil(dive, 30 + 30 * feather);
  else dive.lamp = Math.max(1, dive.lamp - LAMP.burn);
  emit({ kind: 'burn', x, y, good: feather > 0 });
}

const wayOf = (dive: Dive): readonly [number, number] => WAYS[dive.way] ?? [0, 0];

/** The straight step to take now: on a slant the two ways take turns. */
function heading(dive: Dive): [number, number] | null {
  const [dx, dy] = wayOf(dive);
  if (!dx && !dy) return null;
  const { digger, face } = dive;
  const open = (ax: number, ay: number) => kindAt(dive, digger.x + ax, digger.y + ay) !== null;
  if (!dx || !dy) return open(dx, dy) ? [dx, dy] : null;
  const across: [number, number] = [dx, 0];
  const along: [number, number] = [0, dy];
  // `straight` goes back to 0 when a step is done, which is when a slant changes over.
  const [first, second] = face[0] === 0 ? [across, along] : [along, across];
  const keep = dive.dash < 0;
  const order = keep ? [second, first] : [first, second];
  return order.find(([ax, ay]) => open(ax, ay)) ?? null;
}

function moveDigger(state: State, dive: Dive, emit: Emit) {
  const { digger } = dive;
  if (digger.swing > 0) digger.swing--;
  if (digger.go < 1) {
    const shoes = artifact(state, 'giay') ? 2 : 1;
    digger.go = Math.min(1, digger.go + DIG.walk * shoes);
    if (digger.go < 1) return;
    digger.fx = digger.x;
    digger.fy = digger.y;
  }
  const step = heading(dive);
  if (!step) return;
  const [dx, dy] = step;
  if (dx !== dive.face[0] || dy !== dive.face[1]) {
    dive.face = [dx, dy];
    dive.straight = 0;
  }
  const x = digger.x + dx;
  const y = digger.y + dy;
  const kind = kindAt(dive, x, y);
  if (!beastAt(dive, x, y) && (kind === K.open || kind === K.lava)) {
    if (kind === K.lava) {
      dive.cells[at(dive, x, y)] = K.open;
      burn(state, dive, x, y, emit);
    }
    digger.x = x;
    digger.y = y;
    digger.go = 0;
    dive.dash = Math.max(0, dive.dash) + 1;
    dive.straight++;
    arrive(state, dive, emit);
  } else if (digger.swing <= 0) strike(state, dive, x, y, dx, dy, emit);
  else dive.dash = dive.dash > 0 ? dive.dash : -1;
}

function strike(
  state: State,
  dive: Dive,
  x: number,
  y: number,
  dx: number,
  dy: number,
  emit: Emit,
) {
  const { digger } = dive;
  digger.swing = Math.max(2, Math.round(swing(state)));
  dive.strikes++;
  const crit = random(state) < critChance(state);
  const shoes = artifact(state, 'giay');
  const anchor = artifact(state, 'neo');
  let strength = power(state) * (crit ? DIG.crit : 1) * (dive.skewer > 0 ? 3 : 1);
  if (shoes && dive.dash >= 3) strength *= 2 + 4 * shoes;
  if (anchor) strength *= 1 + Math.min(15, dive.straight) * (0.02 + 0.08 * anchor);
  dive.dash = -1;
  emit({ kind: 'strike', x, y, what: kindAt(dive, x, y) ?? 0, crit });
  const tool = TOOLS[toolOf(state.ups.tool)] ?? TOOLS[0];
  for (const [ahead, aside, share] of tool?.reach ?? [])
    hit(
      state,
      dive,
      x + dx * ahead + dy * aside,
      y + dy * ahead + dx * aside,
      strength * share,
      'hand',
      emit,
    );
  const drum = artifact(state, 'trong');
  if (drum && dive.strikes % (15 - 3 * drum) === 0) {
    emit({ kind: 'wave', x: digger.x, y: digger.y });
    around(digger.x, digger.y, 2.3, (cx, cy) =>
      hit(state, dive, cx, cy, power(state) * 2, 'blast', emit),
    );
  }
  const bolt = artifact(state, 'set');
  if (crit && bolt) lightning(state, dive, x, y, 1 + 3 * bolt, strength, emit);
}

function lightning(
  state: State,
  dive: Dive,
  x: number,
  y: number,
  count: number,
  strength: number,
  emit: Emit,
) {
  const near: [number, number][] = [];
  around(x, y, 3.2, (cx, cy) => {
    if (kindAt(dive, cx, cy) || beastAt(dive, cx, cy)) near.push([cx, cy]);
  });
  const to: [number, number][] = [];
  while (near.length && to.length < count) {
    const [cell] = near.splice(randomInt(state, near.length), 1);
    if (cell) to.push(cell);
  }
  emit({ kind: 'bolt', x, y, to });
  for (const [cx, cy] of to) hit(state, dive, cx, cy, strength, 'blast', emit);
}

/** The digger is in a new cell: new ground, new depths, new layers. */
function arrive(state: State, dive: Dive, emit: Emit) {
  const { y } = dive.digger;
  if (bottom(dive) < y + AHEAD) layNext(state, dive);
  if (y <= dive.deepest) return;
  dive.deepest = y;
  const layer = layerAt(y);
  if (y !== TOPS[layer] || layer === dive.from) return;
  const first = layer > state.reached;
  addOil(dive, first ? LAMP.first : LAMP.seam);
  state.reached = Math.max(state.reached, layer);
  emit({ kind: 'layer', layer, first });
}

const PRIZES: Record<number, number> = {
  [K.oreA]: 2,
  [K.oreB]: 5,
  [K.gold]: 8,
  [K.chest]: 9,
  [K.pot]: 3,
  [K.oil]: 6,
  [K.relic]: 12,
  [K.cyan]: 2,
  [K.pink]: 2,
  [K.lime]: 2,
  [K.core]: 1.5,
};

/** What a mole would like in a cell: a beast before most ores. */
const prizeAt = (dive: Dive, x: number, y: number) =>
  beastAt(dive, x, y) ? 7 : (PRIZES[kindAt(dive, x, y) ?? 0] ?? 0);

/** The best thing near a mole that no other mole is after. */
function smell(dive: Dive, mole: Mole): number {
  let best = -1;
  let value = 0;
  for (let dy = -2; dy <= MOLE.sees; dy++)
    for (let dx = -MOLE.sees; dx <= MOLE.sees; dx++) {
      const prize = prizeAt(dive, mole.x + dx, mole.y + dy);
      if (!prize) continue;
      const cell = at(dive, mole.x + dx, mole.y + dy);
      const worthIt = prize / (1 + Math.abs(dx) + Math.abs(dy));
      if (worthIt <= value || dive.moles.some((m) => m !== mole && m.aim === cell)) continue;
      best = cell;
      value = worthIt;
    }
  return best;
}

function moveMole(state: State, dive: Dive, mole: Mole, i: number, emit: Emit) {
  if (mole.swing > 0) mole.swing--;
  if (mole.go < 1) {
    mole.go = Math.min(1, mole.go + MOLE.walk);
    if (mole.go < 1) return;
    mole.fx = mole.x;
    mole.fy = mole.y;
  }
  const { digger } = dive;
  const far = Math.abs(mole.y - digger.y) + Math.abs(mole.x - digger.x) > MOLE.leash;
  if (far) mole.aim = -1;
  else if (mole.aim < 0 || !prizeAt(dive, xOf(mole.aim), yOf(dive, mole.aim)))
    mole.aim = smell(dive, mole);
  const gx = mole.aim >= 0 ? xOf(mole.aim) : digger.x + (i % 2 ? 2 : -2);
  const gy = mole.aim >= 0 ? yOf(dive, mole.aim) : digger.y + 1;
  const dx = Math.sign(gx - mole.x);
  const dy = Math.sign(gy - mole.y);
  if (!dx && !dy) return;
  const across = dx !== 0 && (dy === 0 || Math.abs(gx - mole.x) > Math.abs(gy - mole.y));
  const x = mole.x + (across ? dx : 0);
  const y = mole.y + (across ? 0 : dy);
  const kind = kindAt(dive, x, y);
  if (kind === null) mole.aim = -1;
  else if (!beastAt(dive, x, y) && (kind === K.open || kind === K.lava)) {
    mole.x = x;
    mole.y = y;
    mole.go = 0;
  } else if (mole.swing <= 0) {
    mole.swing = MOLE.swing;
    const share = MOLE.share + MOLE.more * state.ups.claw;
    hit(state, dive, x, y, power(state) * share, 'mole', emit);
  }
}

/** The falling star that opens the way. */
export function meteor(state: State, dive: Dive, emit: Emit) {
  const level = artifact(state, 'sao');
  if (!level) return;
  const { x, y } = dive.digger;
  const rows = 2 + 6 * level;
  for (let dy = 1; dy <= rows; dy++) {
    if (dive.cells.length && bottom(dive) <= y + dy + 1) layNext(state, dive);
    const kind = kindAt(dive, x, y + dy);
    if (kind === null || kind === K.core) break;
    for (const dx of [-1, 0, 1]) {
      const side = kindAt(dive, x + dx, y + dy);
      if (side && side !== K.core) shatter(state, dive, x + dx, y + dy, 'blast', 0, emit);
    }
    if (dy % 3 === 0) emit({ kind: 'boom', x, y: y + dy, r: 1.6, what: 'barrel' });
  }
}

/** One tick of the dive. The lamp going out and the core breaking are for the caller to see. */
export function diveStep(state: State, dive: Dive, emit: Emit) {
  dive.time++;
  // The lamp burns from the first move on.
  if (dive.way || dive.strikes) dive.lamp--;
  if (dive.skewer > 0) dive.skewer--;
  if (dive.hot > 0 && --dive.hot === 0) dive.streak = 0;
  moveDigger(state, dive, emit);
  dive.moles.forEach((mole, i) => {
    moveMole(state, dive, mole, i, emit);
  });
  moveBeasts(state, dive, emit);
  goOff(state, dive, emit);
  flow(state, dive, emit);
}
