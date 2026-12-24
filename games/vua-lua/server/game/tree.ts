/** The tree of trades: how far each node is, what it still lacks and what its next rank costs. */
import {
  type NodeId,
  PERKS,
  type PerkId,
  STATIONS,
  type StationId,
  TREE,
  UPGRADES,
  type UpgradeId,
} from './content.js';
import { grow, levelOf, perk, tidy, up } from './house.js';
import type { Input, State } from './model.js';
import { CREW, FIELD, HEIR, WORKS } from './tuning.js';

const isUpgrade = (id: NodeId): id is UpgradeId => id in UPGRADES;
export const isStation = (id: NodeId): id is StationId => id in STATIONS;
export const isPerk = (id: NodeId): id is PerkId => id in PERKS;

/** How many times a node has been bought; land and hands a farm was given count too. */
export function rankOf(state: State, id: NodeId): number {
  if (id === 'thua') return state.plots.length - FIELD.start;
  if (id === 'nguoi') return state.crew;
  if (isUpgrade(id)) return up(state, id);
  return isStation(id) ? levelOf(state, id) : perk(state, id);
}

export function topOf(state: State, id: NodeId): number {
  if (id === 'thua') return FIELD.plots - FIELD.start;
  if (id === 'nguoi') return CREW.top + perk(state, 'con');
  if (isUpgrade(id)) return UPGRADES[id].max;
  return isStation(id) ? WORKS.top : PERKS[id].max;
}

export const landCost = (state: State) =>
  tidy(grow(FIELD.cost, FIELD.rise, state.plots.length - FIELD.start - 2 * perk(state, 'ruong')));
export const hireCost = (state: State) =>
  tidy(grow(CREW.cost, CREW.rise, state.crew - perk(state, 'con')));
export const buildCost = (state: State, id: StationId) =>
  tidy(grow(STATIONS[id].cost, WORKS.rise, levelOf(state, id)));
export const upgradeCost = (state: State, id: UpgradeId) =>
  tidy(grow(UPGRADES[id].cost, UPGRADES[id].rise, up(state, id)));
export const perkCost = (state: State, id: PerkId) => PERKS[id].cost * (perk(state, id) + 1);

/** What the next rank costs: money, or golden grains for a perk. */
export function priceOf(state: State, id: NodeId): number {
  if (id === 'thua') return landCost(state);
  if (id === 'nguoi') return hireCost(state);
  if (isUpgrade(id)) return upgradeCost(state, id);
  return isStation(id) ? buildCost(state, id) : perkCost(state, id);
}

/** The move that buys a node's next rank. */
export function moveOf(state: State, id: NodeId): Input {
  if (id === 'thua') return { act: 'land' };
  if (id === 'nguoi') return { act: 'hire' };
  if (isUpgrade(id)) return { act: 'upgrade', id };
  if (isStation(id)) return { act: levelOf(state, id) ? 'raise' : 'build', station: id };
  return { act: 'perk', id };
}

/** The family's level a node waits for. */
export const levelFor = (id: NodeId): number =>
  isStation(id) ? STATIONS[id].level : (TREE[id].level ?? 1);

export type Lack = { node: NodeId; rank: number } | { level: number };

/** What must come before a node's first rank. A node that is owned lacks nothing. */
export function lacksOf(state: State, id: NodeId): Lack[] {
  if (rankOf(state, id) > 0) return [];
  const lacks: Lack[] = [];
  const { needs } = TREE[id];
  if (needs && rankOf(state, needs[0]) < needs[1]) lacks.push({ node: needs[0], rank: needs[1] });
  const level = levelFor(id);
  if (level > state.level) lacks.push({ level });
  return lacks;
}
export const isOpen = (state: State, id: NodeId) => lacksOf(state, id).length === 0;

/** Whether the family has, or can soon have, golden grains to feed the tree's roots with. */
export const hasRoots = (state: State) =>
  state.born > 1 || state.gold > 0 || state.level >= HEIR.level;

/** A node that grows from the trunk is told about this many levels before its own. */
const SOON = 2;

/**
 * How a node looks to the player: at its last rank, affordable, too dear, next in line behind
 * something else, or still too far off to be told about.
 */
export type Standing = 'full' | 'ready' | 'dear' | 'next' | 'far';
export function standingOf(state: State, id: NodeId): Standing {
  if (isPerk(id) && !hasRoots(state)) return 'far';
  if (rankOf(state, id) >= topOf(state, id)) return 'full';
  if (isOpen(state, id))
    return (isPerk(id) ? state.gold : state.cash) >= priceOf(state, id) ? 'ready' : 'dear';
  const { needs } = TREE[id];
  if (!needs) return levelFor(id) - state.level <= SOON ? 'next' : 'far';
  return isOpen(state, needs[0]) ? 'next' : 'far';
}
