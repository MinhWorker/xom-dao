/** What the boat can do and what things cost, for the rules and the client alike. */
import { layoutOf, richness } from './bays.js';
import {
  CREATURES,
  HULLS,
  type Hull,
  type Perk,
  TRASH,
  UPGRADES,
  type UpgradeId,
} from './content.js';
import type { Sea, State } from './model.js';
import { BEYOND, FLEET, FRIEND, PER_LEVEL, SWIRL, TRIP } from './tuning.js';

export const hullOf = (state: State): Hull => HULLS[state.hull] ?? (HULLS[0] as Hull);

export function seaOf(state: State): Sea {
  const sea = state.seas[state.bay];
  if (!sea) throw new Error(`no sea ${state.bay}`);
  return sea;
}

/** The share of a bay that is clean, 0 to 1. */
export function cleanOf(state: State, bay: number): number {
  const sea = state.seas[bay];
  if (!sea) return 0;
  return sea.done ? 1 : sea.dirt / layoutOf(bay).dirt;
}

/** The creatures that are back, as places in `CREATURES`. */
export const backOf = (state: State): number[] =>
  state.seas.flatMap((sea, bay) =>
    CREATURES[bay * 4] ? Array.from({ length: sea.back }, (_, i) => bay * 4 + i) : [],
  );

export function perk(state: State, kind: Perk): number {
  let more = 1;
  for (const i of backOf(state)) {
    const creature = CREATURES[i];
    if (creature?.perk === kind) more += creature.by;
  }
  return more;
}

/** Upgrades that end with the last hull's levels. */
const BOUNDED: ReadonlySet<UpgradeId> = new Set(['reach', 'speed', 'swirl', 'tank', 'thrift']);

function levels(state: State, id: keyof typeof PER_LEVEL): number {
  const level = state.ups[id];
  let more = 1 + PER_LEVEL[id] * Math.min(level, BEYOND.from);
  if (!BOUNDED.has(id)) for (let i = BEYOND.from; i < level; i++) more *= BEYOND.grow;
  return more;
}

const freed = (state: State, more: number) => (state.friend > 0 ? more : 1);

export const speedOf = (state: State): number =>
  hullOf(state).speed * levels(state, 'speed') * perk(state, 'speed') * freed(state, FRIEND.speed);

export function reachOf(state: State): number {
  const reach = hullOf(state).reach * levels(state, 'reach') * perk(state, 'reach');
  return state.swirl > 0 ? reach * (SWIRL.reach + SWIRL.reachMore * state.ups.swirl) : reach;
}

/** Kilos a second. */
export const pullOf = (state: State): number =>
  hullOf(state).pull *
  levels(state, 'pull') *
  perk(state, 'pull') *
  freed(state, FRIEND.pull) *
  (state.swirl > 0 ? SWIRL.pull : 1);

export const holdOf = (state: State): number =>
  Math.round(hullOf(state).hold * levels(state, 'hold') * perk(state, 'hold'));

/** Litres of petrol the tank takes, and litres a second at full speed. */
export const tankOf = (state: State): number => TRIP.tank * levels(state, 'tank');
export const burnOf = (state: State): number => hullOf(state).burn / levels(state, 'thrift');

/** What a kilo brings, in thousands of đồng. */
export const priceOf = (state: State): number => levels(state, 'price') * perk(state, 'price');

export const swirlSeconds = (state: State): number =>
  SWIRL.seconds + SWIRL.secondsMore * state.ups.swirl;

/** What a piece weighs in this bay. */
export const weigh = (bay: number, piece: number): number =>
  (TRASH[layoutOf(bay).kind[piece] ?? 0]?.kg ?? 1) * richness(bay);

export const crewSpeed = (state: State): number =>
  speedOf(state) * FLEET.speed * (1 + 0.04 * state.ups.crew);
export const crewHold = (state: State): number =>
  holdOf(state) * FLEET.hold * levels(state, 'crew') * perk(state, 'fleet');
/** The largest class of trash the small boats take. */
export const crewSize = (state: State): number => Math.max(0, state.hull - 1);

/** What visitors to one clean bay leave each second. */
export const guestsOf = (state: State, bay: number): number =>
  layoutOf(bay).bay.guests * cleanOf(state, bay) ** 2 * perk(state, 'guests');

/** All that comes in by itself each second; the small boats only while the player is away. */
export function income(state: State, away = false): number {
  let sum = 0;
  for (let bay = 0; bay < state.seas.length; bay++) sum += guestsOf(state, bay);
  if (away) sum += (state.fleet.length * crewHold(state) * priceOf(state)) / 45;
  return sum;
}

export function topOf(state: State, id: UpgradeId): number {
  const { max, perHull = 0 } = UPGRADES[id];
  if (max !== undefined) return max;
  if (state.hull === HULLS.length - 1 && !BOUNDED.has(id)) return 999;
  return perHull * (state.hull + 1);
}

export const costOf = (state: State, id: UpgradeId): number => {
  const { cost, grow } = UPGRADES[id];
  let price = cost;
  for (let i = 0; i < state.ups[id]; i++) price *= grow;
  // To the two first digits, which is how it is written.
  let unit = 1;
  while (price / unit >= 100) unit *= 10;
  return Math.round(price / unit) * unit;
};
