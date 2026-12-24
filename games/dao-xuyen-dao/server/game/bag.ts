/** What a dive has gathered: the haul, its cash and the lamp's oil. */
import { worth } from './economy.js';
import type { Dive, State } from './model.js';

const HAUL_LAYER = 32;
export const haulKey = (layer: number, kind: number) => layer * HAUL_LAYER + kind;
export const haulOf = (key: number) => ({
  layer: Math.floor(key / HAUL_LAYER),
  kind: key % HAUL_LAYER,
});

/** Puts `count` things worth `cash` in the haul; what is taken out of it is below 0. */
export function stow(dive: Dive, layer: number, kind: number, count: number, cash: number) {
  dive.cash = Math.max(0, dive.cash + cash);
  const key = haulKey(layer, kind);
  const [had, sum] = dive.haul[key] ?? [0, 0];
  dive.haul[key] = [had + count, sum + cash];
}

export function earn(state: State, dive: Dive, layer: number, kind: number, times: number): number {
  const cash = worth(state, layer, kind) * times;
  if (cash === 0) return 0;
  stow(dive, layer, kind, 1, cash);
  return cash;
}

export function addOil(dive: Dive, ticks: number) {
  dive.lamp += ticks;
  dive.full = Math.max(dive.full, dive.lamp);
}
