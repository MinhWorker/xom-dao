/** The numbers of the show. Run `npm run simulate -w @xomdao/game-phao-hoa` after changing one. */
import { PLACES, UPGRADE_IDS, UPGRADES, type UpgradeId } from './content.js';
import { FINE, NIGHTS, type State, TICK_RATE } from './model.js';

/** A shell counts as hit when a spark comes this near its middle. */
const HIT = 15;
/** The most shells in the sky at once. */
export const MOST = 220;
/** Shells of a string, and the way between two. */
export const STRING = 6;
export const LINK = 40;
/** Ticks from being lit to bursting: this many, and up to as many more. */
export const FUSE = 4;
/** Ticks with nothing burning that break a chain, and that end the night while lights are left. */
export const BREAK = TICK_RATE;
export const LINGER = TICK_RATE * 4;
export const EVE_SECONDS = 30;
/** On Giao thừa a light comes back after this many ticks. */
export const LIGHT_BACK = 75;
export const GOLD = 10;
export const CLAPS = 100;
/** The many shells of Giao thừa pay this much of their price. */
export const EVE_PAY = 0.35;
export const WET_PAY = 3;
export const MIX_PAY = 1.5;
/** A cleared sky pays this much of the night again, and a beaten dragon this much. */
export const SWEPT = 0.5;
export const BEATEN = 1;
/** Each dragon brought down adds this much to all pay, for good. */
export const TROPHY = 0.1;
/** Shells a chain sets off for each round the drones hang. */
export const ROUND = 25;
/** Ticks until a drone that has burnt out is back, on Giao thừa. */
export const DRONE_BACK = 240;
/** Each mix known adds this much to all pay. */
export const KNOWN = 0.03;

const ZOOM = [0.72, 1.05, 1.52, 1.95, 2.3];
const WET = [0, 0.1, 0.18, 0.26, 0.34];

export const level = (state: State, id: UpgradeId) => state.ups[id] ?? 0;
const nth = (list: readonly number[], i: number) => list[Math.min(i, list.length - 1)] ?? 0;

/** The sky's size in units, tall for a window that is. */
export function skySize(place: number, tall: boolean) {
  const zoom = nth(ZOOM, place);
  const [w, h] = tall ? [840, 1440] : [1600, 760];
  return { w: Math.round(w * zoom), h: Math.round(h * zoom) };
}

/** Ticks with nothing burning that break the chain. */
export const breakAfter = (state: State) => BREAK + level(state, 'ngoi') * 12;

export const hitRadius = (state: State) => HIT * (1 + level(state, 'to') * 0.08);

/** Shells in the sky, strings not counted. */
export const shellCount = (state: State) =>
  Math.min(MOST, 16 + state.place * 8 + level(state, 'phao') * 4 + level(state, 'day') * 8);

export const wetShare = (state: State) =>
  state.relics.includes('troi-kho') ? 0 : nth(WET, state.place) * (1 - level(state, 'say') * 0.2);

export function costOf(state: State, id: UpgradeId) {
  const { cost, grow } = UPGRADES[id];
  let price = cost;
  for (let i = 0; i < level(state, id); i++) price *= grow;
  // Two figures are enough for a price tag.
  let unit = 1;
  while (price / unit >= 100) unit *= 10;
  return Math.round(price / unit) * unit;
}

/** Whether the player has met the dragon and has something to build drones from. */
export const hasDrones = (state: State) =>
  state.parts > 0 ||
  state.slain > 0 ||
  UPGRADE_IDS.some((id) => UPGRADES[id].drone && state.ups[id]);

export const isOpen = (state: State, id: UpgradeId) => {
  const { needs, drone } = UPGRADES[id];
  // The first parts open the drones' bench.
  if (drone && !hasDrones(state)) return false;
  return needs === null || level(state, needs) > 0;
};

export const purse = (state: State, id: UpgradeId) =>
  UPGRADES[id].drone ? state.parts : state.cash;

export const canBuy = (state: State, id: UpgradeId) =>
  isOpen(state, id) && level(state, id) < UPGRADES[id].max && purse(state, id) >= costOf(state, id);

/** A goal that every workshop can reach in the end. */
const TOP_GOAL = 3000;

export function goalOf(place: number) {
  let goal = PLACES[Math.min(place, PLACES.length - 1)]?.goal ?? 0;
  for (let i = PLACES.length; i <= place; i++) goal *= 1.2;
  return Math.min(TOP_GOAL, Math.round(goal / 5) * 5);
}

/** What a shell's price is multiplied by, before what is its own. */
export function payRate(state: State) {
  let rate = 1 + level(state, 'thuong') * 0.25;
  for (let i = 0; i < state.place; i++) rate *= i ? 3 : 2;
  if (state.relics.includes('khan-dai')) rate *= 1.6;
  rate *= 1 + level(state, 'quay') * 0.25;
  rate *= 1 + level(state, 'ky-luc') * 0.05 * (state.best / 100);
  rate *= 1 + state.slain * TROPHY;
  return rate * (1 + state.found.length * KNOWN);
}

/** What the chain so far adds to a shell's pay: it stops growing at `CLAPS`. */
export const clap = (state: State) =>
  1 + Math.min(CLAPS, state.chain - 1) * (1 + level(state, 'vo-tay')) * 0.005;

/** The nights a dragon comes, the surest first. */
const DRAGON_NIGHTS = [6, 3, NIGHTS, 5, 1, 4];

export function dragonComes(state: State, night = state.night) {
  const n = state.place === 0 ? 0 : (state.place === 1 ? 1 : 3) + level(state, 'san');
  return DRAGON_NIGHTS.slice(0, n).includes(night);
}

/** The dragon grows with the place and with each one brought down. */
export function dragonSize(state: State) {
  const { place, slain } = state;
  const joints = Math.min(32, 6 + place * 3 + slain);
  return {
    joints,
    hp: 1 + Math.floor(Math.min(place, 6) * 0.9 + slain * 1.1 + slain * slain * 0.04),
    need: Math.ceil(joints * 0.7),
    size: nth(ZOOM, place),
  };
}

/** What a part of the dragon picked up counts for. */
export const partsEach = (state: State) =>
  (1 + state.place * 0.25) * (1 + level(state, 'luoi') * 0.25);

/** Speeds are in sixteenths of a unit a tick. */
export const DRIFT = Math.round((9 * FINE) / TICK_RATE);
