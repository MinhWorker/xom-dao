/** What things cost and give, read off the state: shared by the rules and the client. */
import {
  ARTIFACT_IDS,
  type ArtifactId,
  ISLANDS,
  K,
  LAYERS,
  TROPHIES,
  UPGRADES,
  type UpgradeId,
} from './content.js';
import type { State } from './model.js';
import {
  BEAST,
  BOMB,
  DIG,
  GROUND,
  HARD,
  LAMP,
  PRICE,
  RELIC,
  RIG,
  STREAK,
  WORTH,
} from './tuning.js';

/** `base` times `rate` to the whole number `n`, the same bits everywhere. */
export function grow(base: number, rate: number, n: number): number {
  let x = base;
  for (let i = 0; i < n; i++) x *= rate;
  return x;
}

/** The row each layer begins with; one more at the end. */
export const TOPS: readonly number[] = Array.from({ length: LAYERS.length + 1 }, (_, i) =>
  LAYERS.slice(0, i).reduce((rows, layer) => rows + layer.rows, 0),
);
export const ROWS = TOPS.at(-1) ?? 0;
const top = (layer: number) => TOPS[layer] ?? ROWS;

export function layerAt(row: number): number {
  let layer = 0;
  while (layer < LAYERS.length - 1 && row >= top(layer + 1)) layer++;
  return layer;
}

/** The middle of the core. */
export const HEART = top(LAYERS.length - 1) + 6;

/** Metres below the surface at a row, which grow faster the deeper it is. */
export function metresAt(row: number): number {
  if (row <= 0) return Math.max(0, row);
  const layer = layerAt(row);
  const above = layer === 0 ? 0 : (LAYERS[layer - 1]?.floor ?? 0);
  const { floor, rows } = LAYERS[layer] ?? { floor: 0, rows: 1 };
  const deep = layer === LAYERS.length - 1 ? HEART - top(layer) : rows;
  return above + (floor - above) * Math.min(1, (row - top(layer)) / deep);
}

export const island = (state: State) => ISLANDS[state.islands % ISLANDS.length] ?? ISLANDS[0];
export const artifact = (state: State, id: ArtifactId) => state.artifacts[id] ?? 0;
export const spareArtifacts = (state: State, topLevel: number) =>
  ARTIFACT_IDS.filter((id) => artifact(state, id) < topLevel);

/** What a cell takes to break. */
export function hardness(state: State, layer: number, kind: number): number {
  const base = grow(grow(GROUND.hp, GROUND.harder, layer), GROUND.island, state.islands);
  return base * (HARD[kind] ?? 1) * (island(state).id === 'tuyet' ? 1.3 : 1);
}
export const coreHp = (state: State) => hardness(state, LAYERS.length - 1, K.soil) * GROUND.core;

/** The stars a kind of beast has earned, and all of them. */
export const starsOf = (slain: number) => TROPHIES.filter((many) => slain >= many).length;
export const stars = (state: State) => state.slain.reduce((sum, slain) => sum + starsOf(slain), 0);

export const priceShare = (state: State) =>
  (1 + PRICE * state.ups.price) *
  (1 + BEAST.star * stars(state)) *
  (1 + RELIC.bonus * state.relics.length) *
  grow(1, GROUND.islandPay, state.islands);

/** What a cell sells for, before the streak. */
export const worth = (state: State, layer: number, kind: number): number =>
  grow(GROUND.value, GROUND.dearer, layer) * (WORTH[kind] ?? 0) * priceShare(state);

export const power = (state: State) =>
  grow(grow(DIG.power, DIG.stronger, state.ups.tool), DIG.veteran, state.islands);
export const swing = (state: State) => grow(DIG.swing, DIG.quicker, state.ups.pace);
export function lampOf(state: State): number {
  const { id } = island(state);
  return Math.round(
    (LAMP.base + LAMP.more * state.ups.lamp) * (id === 'tuyet' ? 1.25 : id === 'hoa' ? 0.85 : 1),
  );
}
export const critChance = (state: State) =>
  0.03 + DIG.luck * state.ups.luck + (artifact(state, 'set') ? 0.06 : 0);
export const streakTop = (state: State) => STREAK.base + STREAK.more * state.ups.streak;
export const streakPay = (streak: number) => 1 + STREAK.step * streak;
export const bombsOf = (state: State) => state.ups.bomb;
export const bombPower = (state: State) =>
  power(state) * grow(BOMB.power, BOMB.stronger, state.ups.blast);
export const bombRadius = (state: State) => BOMB.radius + BOMB.wider * state.ups.blast;
export function molesOf(state: State): number {
  const bell = artifact(state, 'chuong');
  return state.ups.mole + (bell ? bell + 1 : 0);
}

export const cost = (state: State, id: UpgradeId) =>
  Math.round(grow(UPGRADES[id].cost, UPGRADES[id].rise, state.ups[id]));
export const offered = (state: State, id: UpgradeId) =>
  state.reached >= UPGRADES[id].from || state.ups[id] > 0 || state.islands > 0;

export const rigCost = (layer: number, level: number) =>
  Math.round(grow(grow(GROUND.value * RIG.cost, GROUND.dearer, layer), RIG.rise, level));
/** Coins a second from a layer's rig at a level. */
export const rigYield = (state: State, layer: number, level: number) =>
  worth(state, layer, K.oreA) * RIG.yield * level * grow(1, 2, Math.floor(level / RIG.every));
export const income = (state: State) =>
  state.rigs.reduce((sum, level, layer) => sum + rigYield(state, layer, level), 0);

/** The most points the ranking can keep. */
const MAX_SCORE = 2 ** 31 - 1;
const CORE_M = LAYERS.at(-1)?.floor ?? 0;
export const scoreOf = (state: State) =>
  Math.min(MAX_SCORE, state.islands * CORE_M + Math.floor(metresAt(state.deepest)));
