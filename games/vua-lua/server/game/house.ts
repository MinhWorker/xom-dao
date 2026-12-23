/** What every part of the farm shares: the store, upgrades, counters, seasons and prices. */
import { random } from '@xomdao/solo';
import {
  IN_SEASON,
  ITEMS,
  type Item,
  type PerkId,
  type StationId,
  type UpgradeId,
} from './content.js';
import type { Emit, State } from './model.js';
import { FAME, MARKET, SEASON_DAYS, STORE } from './tuning.js';

export const up = (state: State, id: UpgradeId) => state.ups[id] ?? 0;
export const perk = (state: State, id: PerkId) => state.perks[id] ?? 0;
export const levelOf = (state: State, id: StationId) => state.works[id]?.level ?? 0;

/** 0 Xuân, 1 Hạ, 2 Thu, 3 Đông. */
export const seasonOf = (state: State) => Math.floor(state.day / SEASON_DAYS) % 4;

/** `base` times `rise`, `times` times over (`Math.pow` differs between browsers). */
export function grow(base: number, rise: number, times: number): number {
  let x = base;
  for (let i = 0; i < times; i++) x *= rise;
  return x;
}

/** A price as the player reads it: two leading digits, then zeros. */
export function tidy(x: number): number {
  let unit = 1;
  while (x / unit >= 100) unit *= 10;
  return Math.max(1, Math.round(x / unit)) * unit;
}

/** `x` as a whole number that is right on average. */
export function whole(state: State, x: number): number {
  const n = Math.floor(x);
  return n + (random(state) < x - n ? 1 : 0);
}

/** How many of each good the store holds. */
export const cap = (state: State) =>
  Math.round(grow(STORE.cap, STORE.more, up(state, 'kho')) / 5) * 5;
export const room = (state: State, item: Item) => cap(state) - state.store[item];

/** Puts goods in the store. A harvest or batch under way may go over the top by what it brings. */
export function give(state: State, item: Item, n: number) {
  state.store[item] += n;
  if (!state.known.includes(item)) state.known.push(item);
}

export function count(state: State, name: string, n = 1) {
  if (n > 0) state.counts[name] = (state.counts[name] ?? 0) + n;
}

/** Everything that comes in counts towards the income, which the house earns part of alone. */
export function earn(state: State, cash: number) {
  state.cash += cash;
  state.took += cash;
}

export const no = (emit: Emit, why: string) => emit({ kind: 'no', why });

/** What one of a good is worth with nobody having sold any: signboard, season and fashion. */
export function worth(state: State, item: Item): number {
  const season = IN_SEASON[seasonOf(state)]?.includes(item) ? MARKET.season : 1;
  return (
    ITEMS[item].price *
    (1 + 0.06 * up(state, 'bien')) *
    (1 + 0.15 * perk(state, 'thom')) *
    (1 + 0.05 * Math.max(0, state.level - 14)) *
    Math.max(season, state.hot === item ? MARKET.hot : 1)
  );
}

/** Fame it takes in all to reach a level. */
export function fameFor(level: number): number {
  let need = 0;
  let step: number = FAME.first;
  for (let l = 2; l <= level; l++) {
    need += Math.round(step);
    step = l < 10 ? step * FAME.rise : step * FAME.late * FAME.late;
  }
  return need;
}
