/** Hurting foes: how much, what else it does to them, and what they leave. */
import { random } from '@xomdao/solo';
import { foeOf, type Harm } from './content.js';
import { cellOf, type Ground } from './field.js';
import { type Emit, type FoeState, type State, TICK_RATE } from './model.js';
import { burnOf, foeBounty, foeHp, hardChance, jumpsOf, lootOf, luckOf } from './power.js';
import { HARD, SPARK, STORM } from './tuning.js';

export const flies = (foe: FoeState): boolean => foeOf(foe.k).gait === 'fly';
export const wet = (ground: Ground, foe: FoeState): boolean =>
  !flies(foe) && Boolean(ground.water[cellOf(foe.x, foe.y)]);

export interface Blow {
  harm: Harm;
  dmg: number;
  /** From the main weapon: may hit a weak spot, and fills the storm. */
  main?: boolean;
  /** No mark of its own on screen: it goes on all the time. */
  quiet?: boolean;
}

export function hurt(state: State, ground: Ground, foe: FoeState, blow: Blow, emit: Emit) {
  if (foe.hp <= 0) return;
  const { harm, main } = blow;
  const { takes, boss } = foeOf(foe.k);
  let dmg = blow.dmg * (takes?.[harm] ?? 1);
  if (boss) dmg *= 1 + 0.2 * state.perks.gan;
  if (harm === 'set' && wet(ground, foe)) dmg *= SPARK.wet;
  const hard = Boolean(main) && random(state) < hardChance(state);
  if (hard) dmg *= HARD;
  foe.hp -= dmg;
  if (main && state.storm <= 0) fill(state, STORM.perHit, emit);
  if (!blow.quiet || foe.hp <= 0)
    emit({ kind: 'hit', id: foe.id, x: foe.x, y: foe.y, harm, dmg, hard });
  if (foe.hp <= 0) slay(state, foe, emit);
}

export function fill(state: State, by: number, emit: Emit) {
  if (!state.ups.than || state.charge >= 1) return;
  state.charge = Math.min(1, state.charge + by * (1 + 0.2 * state.perks.duoi));
  if (state.charge >= 1) emit({ kind: 'ready' });
}

function slay(state: State, foe: FoeState, emit: Emit) {
  const lucky = random(state) < luckOf(state);
  const cash = Math.max(
    1,
    Math.round(foeBounty(foe.k, state.night) * lootOf(state) * (lucky ? 5 : 1)),
  );
  state.cash += cash;
  state.loot += cash;
  state.slain++;
  emit({ kind: 'slain', id: foe.id, k: foe.k, x: foe.x, y: foe.y, cash, lucky });
}

/** Sets a foe on fire; water keeps it out. */
export function ignite(state: State, ground: Ground, foe: FoeState, dmg: number) {
  if (wet(ground, foe)) return;
  const { share, seconds } = burnOf(state);
  foe.burn = Math.round(seconds * TICK_RATE);
  foe.hot = Math.max(foe.hot, dmg * share);
}

export function within(state: State, x: number, y: number, r: number): FoeState[] {
  return state.foes.filter((foe) => {
    const far = r + foeOf(foe.k).r;
    const dx = foe.x - x;
    const dy = foe.y - y;
    return foe.hp > 0 && dx * dx + dy * dy <= far * far;
  });
}

/** A stone lands: the middle takes all of it, the edge half. */
export function blast(
  state: State,
  ground: Ground,
  at: { x: number; y: number; r: number },
  dmg: number,
  main: boolean,
  emit: Emit,
) {
  emit({ kind: 'boom', x: at.x, y: at.y, r: at.r });
  for (const foe of within(state, at.x, at.y, at.r)) {
    if (flies(foe)) continue;
    const dx = foe.x - at.x;
    const dy = foe.y - at.y;
    const share = Math.sqrt(dx * dx + dy * dy) / (at.r + foeOf(foe.k).r);
    hurt(state, ground, foe, { harm: 'da', dmg: dmg * (1 - share * 0.5), main }, emit);
  }
}

/** Lightning strikes near a place and jumps on, each time a little weaker. */
export function strike(
  state: State,
  ground: Ground,
  at: { x: number; y: number },
  dmg: number,
  emit: Emit,
) {
  const path = [{ x: at.x, y: at.y }];
  const been = new Set<number>();
  let from = at;
  let reach: number = SPARK.near;
  let power = dmg;
  for (let jump = 0; jump <= jumpsOf(state); jump++) {
    let best: FoeState | null = null;
    let least = reach * reach;
    for (const foe of state.foes) {
      if (foe.hp <= 0 || been.has(foe.id)) continue;
      const dx = foe.x - from.x;
      const dy = foe.y - from.y;
      const far = dx * dx + dy * dy - foeOf(foe.k).r;
      if (far < least) {
        least = far;
        best = foe;
      }
    }
    if (!best) break;
    been.add(best.id);
    path.push({ x: best.x, y: best.y });
    // Water carries it farther.
    reach = SPARK.jump * (wet(ground, best) ? 1.5 : 1);
    from = { x: best.x, y: best.y };
    hurt(state, ground, best, { harm: 'set', dmg: power, main: true }, emit);
    power *= SPARK.keep;
  }
  emit({ kind: 'bolt', path });
}

export const fullHp = (state: State, foe: FoeState): number => foeHp(foe.k, state.night);
