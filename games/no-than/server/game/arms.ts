/** The player's weapon and the towers: a tick of all that shoots. */
import { cos, sin } from '@xomdao/solo';
import { ARMS, foeOf } from './content.js';
import { cellOf, type Ground, middleOf } from './field.js';
import { light } from './foes.js';
import { blast, fill, flies, hurt, ignite, strike, within } from './harm.js';
import {
  BOW,
  type Emit,
  type FoeState,
  H,
  type State,
  TICK_RATE,
  type Tower,
  W,
  WALL,
} from './model.js';
import {
  armDamage,
  armRate,
  boltsOf,
  pierceOf,
  stoneReach,
  stormSeconds,
  towerDamage,
  towerRange,
  towerRate,
} from './power.js';
import { BOLT, ELEPHANT, FLAME, GONG, STONE, STORM } from './tuning.js';

/** Which way the bow points, as a direction one long. */
export function aimOf(state: State): { x: number; y: number; far: number } {
  const dx = Math.max(0.8, state.aim.x - BOW.x);
  const dy = state.aim.y - BOW.y;
  const far = Math.sqrt(dx * dx + dy * dy);
  return { x: dx / far, y: dy / far, far };
}

function loose(state: State, dmg: number, turn: number, left: number, gold: boolean) {
  const aim = aimOf(state);
  const c = cos(turn);
  const s = sin(turn);
  const x = aim.x * c - aim.y * s;
  const y = aim.x * s + aim.y * c;
  state.bolts.push({
    ...{ x: BOW.x + x * 1.1, y: BOW.y + y * 1.1, dx: x * BOLT.speed, dy: y * BOLT.speed },
    ...{ dmg, left, hit: [], gold },
  });
}

function fire(state: State, ground: Ground, emit: Emit) {
  const { arm, aim } = state;
  const dmg = armDamage(state, arm);
  emit({ kind: 'shot', arm, x: aim.x, y: aim.y });
  switch (arm) {
    case 'no': {
      const n = boltsOf(state);
      for (let i = 0; i < n; i++)
        loose(state, dmg, (i - (n - 1) / 2) * BOLT.fan, pierceOf(state), false);
      return;
    }
    case 'da': {
      const { far } = aimOf(state);
      const t = Math.round(STONE.flight + far * STONE.perCell);
      state.lobs.push({ x: Math.max(WALL + 0.5, aim.x), y: aim.y, t, dmg, r: stoneReach(state) });
      return;
    }
    case 'lua': {
      const way = aimOf(state);
      for (const foe of state.foes) {
        const dx = foe.x - BOW.x;
        const dy = foe.y - BOW.y;
        const far = Math.sqrt(dx * dx + dy * dy) || 1;
        if (foe.hp <= 0 || far > FLAME.range + 1.5) continue;
        if ((dx * way.x + dy * way.y) / far < FLAME.narrow - foeOf(foe.k).r * 0.05) continue;
        hurt(state, ground, foe, { harm: 'lua', dmg, main: true }, emit);
        ignite(state, ground, foe, dmg * ARMS.lua.rate * 0.5);
      }
      for (let far = 2; far < FLAME.range + 1.5; far += 0.5)
        light(state, cellOf(BOW.x + way.x * far, BOW.y + way.y * far), emit);
      return;
    }
    case 'set':
      strike(state, ground, aim, dmg, emit);
  }
}

/** Nobody holds the bow: the turtle aims at who is closest to the wall. */
function turtleAims(state: State) {
  let first: FoeState | null = null;
  for (const foe of state.foes)
    if (
      foe.hp > 0 &&
      foe.x < W - 0.5 &&
      (state.arm !== 'da' || !flies(foe)) &&
      (!first || foe.x < first.x)
    )
      first = foe;
  if (first) state.aim = { x: first.x - 0.4, y: first.y };
}

export function startStorm(state: State, emit: Emit) {
  if (state.phase !== 'night' || state.charge < 1) return;
  state.charge = 0;
  state.storm = Math.round(stormSeconds(state) * TICK_RATE);
  emit({ kind: 'storm' });
}

export function mainStep(state: State, ground: Ground, emit: Emit) {
  state.idle++;
  if (state.perks.nhac && state.idle > TICK_RATE * 2) {
    turtleAims(state);
    if (state.charge >= 1 && state.foes.length > 7) startStorm(state, emit);
  }
  if (state.storm > 0) {
    state.storm--;
    if (state.storm % 2 === 0) {
      const dmg = armDamage(state, 'no') * STORM.dmg;
      const swing = sin(state.storm * 0.41) * STORM.fan;
      loose(state, dmg, swing, 99, true);
      loose(state, dmg, -swing * 0.6, 99, true);
    }
  } else fill(state, STORM.fill / TICK_RATE, emit);
  if (state.cd > 0) state.cd--;
  if (state.cd <= 0 && state.foes.length) {
    // Parts of a tick are kept, so that every bit of speed counts.
    state.cd += TICK_RATE / armRate(state, state.arm);
    fire(state, ground, emit);
  }
}

export function boltsStep(state: State, ground: Ground, emit: Emit) {
  for (const bolt of state.bolts) {
    const { x, y, dx, dy } = bolt;
    const long = dx * dx + dy * dy;
    // The foes on this tick's way, the closest first.
    const met: { foe: FoeState; at: number }[] = [];
    for (const foe of state.foes) {
      if (foe.hp <= 0 || foe.x - x > 2 || x - foe.x > 2) continue;
      const at = Math.max(0, Math.min(1, ((foe.x - x) * dx + (foe.y - y) * dy) / long));
      const ox = foe.x - x - dx * at;
      const oy = foe.y - y - dy * at;
      const r = foeOf(foe.k).r + BOLT.r;
      if (ox * ox + oy * oy <= r * r && !bolt.hit.includes(foe.id)) met.push({ foe, at });
    }
    met.sort((a, b) => a.at - b.at);
    for (const { foe } of met) {
      if (bolt.left < 0) break;
      hurt(state, ground, foe, { harm: 'ten', dmg: bolt.dmg, main: true }, emit);
      bolt.hit.push(foe.id);
      bolt.left--;
    }
    bolt.x += dx;
    bolt.y += dy;
  }
  state.bolts = state.bolts.filter(
    ({ x, y, left }) => left >= 0 && x < W + 1 && y > -1 && y < H + 1,
  );
  for (const lob of state.lobs) {
    if (--lob.t > 0) continue;
    blast(state, ground, lob, lob.dmg, true, emit);
  }
  state.lobs = state.lobs.filter(({ t }) => t > 0);
}

/** Who a tower goes for: the one closest to the wall within its reach. */
function targetOf(state: State, x: number, y: number, range: number, air: boolean) {
  let best: FoeState | null = null;
  for (const foe of state.foes) {
    if (foe.hp <= 0 || foe.x > W - 0.3 || (!air && flies(foe))) continue;
    const dx = foe.x - x;
    const dy = foe.y - y;
    if (dx * dx + dy * dy <= range * range && (!best || foe.x < best.x)) best = foe;
  }
  return best;
}

function towerFires(state: State, ground: Ground, tower: Tower, emit: Emit): boolean {
  const { x, y } = middleOf(tower.at);
  const range = towerRange(state, tower.kind, ground.lands[tower.at]?.kind === 'go');
  const dmg = towerDamage(state, tower);
  switch (tower.kind) {
    case 'choi': {
      const foe = targetOf(state, x, y, range, true);
      if (!foe) return false;
      emit({ kind: 'tower', at: tower.at, x: foe.x, y: foe.y });
      hurt(state, ground, foe, { harm: 'ten', dmg }, emit);
      return true;
    }
    case 'coi': {
      const foe = targetOf(state, x, y, range, false);
      if (!foe) return false;
      emit({ kind: 'tower', at: tower.at, x: foe.x, y: foe.y });
      blast(state, ground, { x: foe.x, y: foe.y, r: stoneReach(state) * 0.9 }, dmg, false, emit);
      return true;
    }
    case 'be': {
      const near = within(state, x, y, range);
      if (!near.length) return false;
      emit({ kind: 'tower', at: tower.at, x, y });
      for (const foe of near) {
        hurt(state, ground, foe, { harm: 'lua', dmg }, emit);
        ignite(state, ground, foe, dmg);
      }
      for (const land of state.lands) {
        const at = middleOf(land.at);
        if ((at.x - x) * (at.x - x) + (at.y - y) * (at.y - y) <= range * range)
          light(state, land.at, emit);
      }
      return true;
    }
    case 'chieng': {
      const near = within(state, x, y, range);
      if (!near.length) return false;
      emit({ kind: 'tower', at: tower.at, x, y });
      for (const foe of near) {
        const { boss } = foeOf(foe.k);
        foe.slow = Math.round(GONG.slow * TICK_RATE);
        if (!boss) foe.stun = Math.round(GONG.stun * TICK_RATE);
        hurt(state, ground, foe, { harm: 'set', dmg }, emit);
      }
      return true;
    }
    case 'voi': {
      const due = state.foes.some(
        (foe) => foe.hp > 0 && !flies(foe) && foe.x > x && Math.abs(foe.y - y) < 1.3,
      );
      if (!due) return false;
      state.herd.push({ x, y, dmg, hit: [] });
      emit({ kind: 'tower', at: tower.at, x: W, y });
      return true;
    }
  }
}

export function towersStep(state: State, ground: Ground, emit: Emit) {
  for (const tower of state.towers) {
    if (tower.hp <= 0) continue;
    if (tower.jam > 0) {
      tower.jam--;
      continue;
    }
    if (tower.cd > 0) tower.cd--;
    if (tower.cd > 0) continue;
    if (towerFires(state, ground, tower, emit)) tower.cd += TICK_RATE / towerRate(state, tower);
    else tower.cd = 3;
  }
  for (const elephant of state.herd) {
    elephant.x += ELEPHANT.speed;
    for (const foe of within(state, elephant.x, elephant.y, 0.75)) {
      if (flies(foe) || elephant.hit.includes(foe.id)) continue;
      elephant.hit.push(foe.id);
      if (!foeOf(foe.k).boss) foe.x = Math.min(W, foe.x + ELEPHANT.push);
      hurt(state, ground, foe, { harm: 'da', dmg: elephant.dmg }, emit);
    }
  }
  state.herd = state.herd.filter(({ x }) => x < W + 1);
}
