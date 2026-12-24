/** What the nest is worth: how many ants, how strong and fast, and what things cost. */
import { foodOf, type Kind, PERKS, type PerkId, ROOMS, type RoomId, ZONES } from './content.js';
import type { State } from './model.js';
import { BOOK, COLONY, HONEY, HOUSE, RALLY, TRAILS } from './tuning.js';

/** `base` times `rise` for each step: `Math.pow` is not the same on every machine. */
export function grow(base: number, rise: number, steps: number) {
  let x = base;
  for (let i = 0; i < steps; i++) x *= rise;
  return x;
}

/** Two figures and noughts. */
export function tidy(x: number) {
  let unit = 1;
  while (x / unit >= 100) unit *= 10;
  return Math.round(x / unit) * unit;
}

export const level = (state: State, room: RoomId) => state.rooms[room] ?? 0;
export const perk = (state: State, id: PerkId) => state.perks[id] ?? 0;

export const workersAt = (rank: number) => 5 + 2 * rank + 3 * (grow(1, 1.17, rank) - 1);
export const soldiersAt = (rank: number) => (rank ? 1 + rank + 1.5 * (grow(1, 1.18, rank) - 1) : 0);

const more = (state: State) => 1 + 0.3 * perk(state, 'dong');
export const workersOf = (state: State) => Math.floor(workersAt(level(state, 'tho')) * more(state));
export const soldiersOf = (state: State) =>
  Math.floor(soldiersAt(level(state, 'linh')) * more(state));

/** What one worker carries and lifts. */
export const strengthAt = (rank: number) => grow(1, 1.22, rank);
export const strength = (state: State) =>
  strengthAt(level(state, 'ham')) * (1 + 0.35 * perk(state, 'khoe'));

export const speedAt = (rank: number) => 1 + 0.12 * rank;
export const speed = (state: State) =>
  COLONY.speed * speedAt(level(state, 'chan')) * (state.rally > 0 ? RALLY.times : 1);

/** Squads that leave the nest a second. */
export const doorAt = (rank: number) => 1.2 + 0.75 * rank;

export const trailsOf = (state: State) => TRAILS.start + level(state, 'mui');
export const rallyLasts = (rank: number) => RALLY.lasts + RALLY.more * rank;
export const rallyWait = (rank: number) => RALLY.wait - RALLY.less * rank;

/** All the strength of the colony put together. */
export const might = (state: State) =>
  (workersOf(state) + soldiersOf(state) * COLONY.major) * strength(state);

/** Ants in the squad at place `i` of `squads`, of `ants` in all. */
export const headcount = (ants: number, squads: number, i: number) =>
  Math.floor((ants * (i + 1)) / squads) - Math.floor((ants * i) / squads);

export const costOf = (state: State, room: RoomId) =>
  tidy(grow(ROOMS[room].cost, ROOMS[room].rise, level(state, room)));

export const perkCost = (state: State, id: PerkId) => PERKS[id].cost * (perk(state, id) + 1);

const richer = (state: State) => grow(1, HOUSE.feeds, state.house - 1);
const heavier = (state: State) => grow(1, HOUSE.weight, state.house - 1);

/** How much better all food is, for the queen's nose and the book. */
export const taste = (state: State) =>
  (1 + 0.4 * perk(state, 'thom')) * (1 + BOOK * Object.keys(state.book).length);

/** What a bit, or a whole, of this feeds in the present place, honey aside. */
export function worth(state: State, kind: Kind) {
  const food = foodOf(kind);
  const each = 'feeds' in food ? food.feeds : 1;
  return each * (ZONES[state.zone]?.feeds ?? 1) * richer(state) * taste(state);
}

export const sweetness = (state: State) => (state.sweet > 0 ? HONEY.times : 1);

export function weightOf(state: State, kind: Kind) {
  const food = foodOf(kind);
  return 'weight' in food ? food.weight * (ZONES[state.zone]?.weight ?? 1) * heavier(state) : 0;
}

/** Hp of the foes here against the table's. */
export const toughness = (state: State) => (ZONES[state.zone]?.weight ?? 1) * heavier(state) * 0.2;

/** Royal jelly for moving house now; 0 while the queen cannot. */
export function jellyFor(state: State) {
  if (state.open < HOUSE.open) return 0;
  let jelly = 1;
  while ((jelly + 1) * (jelly + 1) * (jelly + 1) * HOUSE.food <= state.run) jelly++;
  return jelly;
}
