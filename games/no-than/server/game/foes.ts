/** A tick of the foes: where they come from, the way they take, what they bite and the bosses' tricks. */
import { random } from '@xomdao/solo';
import { foeOf, kindOf } from './content.js';
import { cellOf, columnOf, type Ground, middleOf } from './field.js';
import { flies, fullHp, hurt, wet, within } from './harm.js';
import { type Emit, type FoeState, H, type State, TICK_RATE, W, WALL } from './model.js';
import { nightOf } from './nights.js';
import { foeBite, foeHp, foeSpeed, oilPower, spikeDamage, thorns, waterSlow } from './power.js';
import { MOUND, OIL, SLOWED, TRICK, WATER } from './tuning.js';

/** The most foes on the field: the rest wait in the dark. */
const CROWD = 90;

export function addFoe(state: State, k: number, x: number, y: number, emit: Emit): FoeState {
  const { skill } = foeOf(k);
  const foe: FoeState = {
    ...{ id: state.nextId++, k, x, y, hp: foeHp(k, state.night), o: random(state) * 2 - 1 },
    ...{ slow: 0, stun: 0, burn: 0, hot: 0, cd: 0, dash: 0 },
    t: skill ? Math.round(skill.every * TICK_RATE * 0.6) : 0,
  };
  state.foes.push(foe);
  const first = !((state.met >> k) & 1);
  state.met |= 1 << k;
  emit({ kind: 'come', id: foe.id, first });
  return foe;
}

/** Lets out of the dark who is due. */
export function arrive(state: State, emit: Emit) {
  const { arrivals } = nightOf(state.night);
  for (;;) {
    const next = arrivals[state.come];
    if (!next || next.tick > state.clock || state.foes.length >= CROWD) return;
    state.come++;
    addFoe(state, next.kind, W + 0.4, next.y, emit);
  }
}

function bite(state: State, foe: FoeState, ground: Ground, emit: Emit) {
  if (foe.cd > 0) return;
  foe.cd = TICK_RATE;
  const dmg = foeBite(foe.k, state.night);
  state.hp -= dmg;
  emit({ kind: 'bite', x: foe.x, y: foe.y, dmg });
  const back = thorns(state);
  if (back) hurt(state, ground, foe, { harm: 'ten', dmg: back }, emit);
}

function hack(state: State, foe: FoeState, ground: Ground, at: number, emit: Emit) {
  if (foe.cd > 0) return;
  foe.cd = TICK_RATE;
  const thing = ground.towers[at] ?? ground.lands[at];
  if (!thing) return;
  thing.hp -= foeBite(foe.k, state.night) * (foeOf(foe.k).gait === 'ram' ? 1.6 : 1);
  emit({ kind: 'hack', at });
  if (thing.hp > 0) return;
  thing.hp = 0;
  ground.block[at] = 0;
  emit({ kind: 'broken', at });
}

function trick(state: State, foe: FoeState, emit: Emit) {
  const { skill, r } = foeOf(foe.k);
  if (!skill || --foe.t > 0) return;
  foe.t = Math.round(skill.every * TICK_RATE);
  if (foe.x > W - 1.5) return;
  const call = () => {
    const kind = kindOf(skill.calls ?? '');
    if (kind < 0) return;
    for (let i = 0; i < (skill.n ?? 1) && state.foes.length < CROWD; i++) {
      const y = Math.max(0.5, Math.min(H - 0.5, foe.y + (random(state) - 0.5) * (r + 1.5) * 2));
      addFoe(state, kind, Math.min(W, foe.x + 0.4 + random(state)), y, emit);
    }
  };
  switch (skill.what) {
    case 'heal': {
      const near = within(state, foe.x, foe.y, TRICK.reach).filter(
        (it) => it.hp < fullHp(state, it) && !foeOf(it.k).boss,
      );
      if (!near.length) {
        foe.t = 10;
        return;
      }
      for (const it of near)
        it.hp = Math.min(fullHp(state, it), it.hp + fullHp(state, it) * TRICK.heal);
      break;
    }
    case 'call':
      call();
      break;
    case 'jam': {
      const near = state.towers
        .filter((tower) => tower.hp > 0)
        .map((tower) => {
          const { x, y } = middleOf(tower.at);
          return { tower, far: (x - foe.x) * (x - foe.x) + (y - foe.y) * (y - foe.y) };
        })
        .sort((a, b) => a.far - b.far || a.tower.at - b.tower.at);
      for (const { tower } of near.slice(0, skill.n ?? 1))
        tower.jam = Math.round(TRICK.jam * TICK_RATE);
      break;
    }
    case 'dash':
      foe.dash = Math.round(TRICK.dash * TICK_RATE);
      break;
    case 'crow':
      for (const tower of state.towers) tower.jam = Math.round(TRICK.crow * TICK_RATE);
      call();
  }
  emit({ kind: 'trick', id: foe.id, what: skill.what });
}

/** What the ground under a foe does to it; returns its share of speed. */
function tread(state: State, foe: FoeState, ground: Ground, emit: Emit): number {
  if (flies(foe)) return 1;
  const at = cellOf(foe.x, foe.y);
  const land = ground.lands[at];
  const every = (state.clock + foe.id) % 10 === 0;
  if (land?.kind === 'chong' && every)
    hurt(state, ground, foe, { harm: 'ten', dmg: spikeDamage(state) / 3, quiet: true }, emit);
  if (land?.kind === 'dau') {
    if (land.hp > 0 && every)
      hurt(
        state,
        ground,
        foe,
        { harm: 'lua', dmg: (OIL.dmg * oilPower(state)) / 3, quiet: true },
        emit,
      );
    else if (foe.burn > 0) light(state, at, emit);
  }
  if (ground.water[at])
    return foeOf(foe.k).gait === 'swim' ? WATER.swim : WATER.slow * waterSlow(state);
  return land?.kind === 'go' ? MOUND.slow : 1;
}

/** Sets a trench of oil on fire, if there is one and it is full. */
export function light(state: State, at: number, emit: Emit) {
  const land = state.lands.find((it) => it.at === at);
  if (land?.kind !== 'dau' || land.hp !== 0) return;
  land.hp = OIL.seconds * TICK_RATE;
  emit({ kind: 'ablaze', at });
}

/** Trenches burn out, light the ones beside them and fill again. */
export function smoulder(state: State, emit: Emit) {
  for (const land of state.lands) {
    if (land.kind !== 'dau' || land.hp === 0) continue;
    if (land.hp < 0) {
      land.hp++;
      continue;
    }
    if (land.hp === OIL.seconds * TICK_RATE - OIL.spread)
      for (const next of [land.at - 1, land.at + 1, land.at - W, land.at + W])
        light(state, next, emit);
    land.hp--;
    if (land.hp === 0) land.hp = -OIL.dry * TICK_RATE;
  }
}

function move(state: State, foe: FoeState, ground: Ground, share: number, emit: Emit) {
  const { gait, r } = foeOf(foe.k);
  const pace =
    ((foeSpeed(foe.k, state.night) * (1 + foe.o * 0.08)) / TICK_RATE) *
    share *
    (foe.slow > 0 ? SLOWED : 1) *
    (foe.dash > 0 ? TRICK.rush : 1);
  if (foe.x - Math.min(r, 0.5) <= WALL + 0.05) {
    bite(state, foe, ground, emit);
    return;
  }
  if (gait === 'fly') {
    foe.x -= pace;
    return;
  }
  const here = cellOf(foe.x, foe.y);
  const to = foe.x >= W ? here : (ground.next[gait][here] ?? -1);
  if (to < 0) {
    foe.x -= pace;
    return;
  }
  const goal = middleOf(to);
  const side = foe.o * 0.3;
  const dx = goal.x + (columnOf(to) === columnOf(here) ? side : 0) - foe.x;
  const dy = goal.y + (columnOf(to) === columnOf(here) ? 0 : side) - foe.y;
  if (gait !== 'hop' && ground.block[to] === 1) {
    const room = 0.5 + Math.min(r, 0.45);
    if (Math.abs(goal.x - foe.x) <= room && Math.abs(goal.y - foe.y) <= room) {
      hack(state, foe, ground, to, emit);
      return;
    }
  }
  const far = Math.sqrt(dx * dx + dy * dy) || 1;
  foe.x += (dx / far) * Math.min(pace, far);
  foe.y += (dy / far) * Math.min(pace, far);
}

export function foesStep(state: State, ground: Ground, emit: Emit) {
  // Those a trick calls in wait for the next tick.
  const { length } = state.foes;
  for (let i = 0; i < length; i++) {
    const foe = state.foes[i] as FoeState;
    if (foe.hp <= 0) continue;
    if (foe.cd > 0) foe.cd--;
    if (foe.slow > 0) foe.slow--;
    if (foe.dash > 0) foe.dash--;
    if (foe.burn > 0) {
      foe.burn--;
      if (wet(ground, foe)) foe.burn = 0;
      else if (foe.burn % 10 === 0)
        hurt(state, ground, foe, { harm: 'lua', dmg: foe.hot / 3, quiet: true }, emit);
      if (foe.burn === 0) foe.hot = 0;
    }
    const share = tread(state, foe, ground, emit);
    if (foe.hp <= 0) continue;
    if (foe.stun > 0) {
      foe.stun--;
      continue;
    }
    trick(state, foe, emit);
    move(state, foe, ground, share, emit);
  }
}
