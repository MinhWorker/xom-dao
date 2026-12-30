/** What the player's things can do and cost, for the rules and the client alike. */
import {
  ARMS,
  type ArmId,
  BUILDS,
  type BuildId,
  foeOf,
  LAND_IDS,
  type LandId,
  NODES,
  type NodeId,
  PERKS,
  type PerkId,
  PLACES,
  type Place,
  TOWERS,
  type TowerId,
} from './content.js';
import type { State, Tower } from './model.js';
import {
  AWAY,
  CITY_HP,
  CLAWS,
  FLAME,
  HURRY,
  MOUND,
  NIGHT,
  RAISE,
  SPARK,
  SPIKES,
  STEEP,
  STONE,
  STORM,
} from './tuning.js';

/** `by` to the power of a whole number, by multiplying: `Math.pow` differs between machines. */
export function grown(by: number, times: number): number {
  let out = 1;
  let square = by;
  for (let n = Math.max(0, Math.floor(times)); n > 0; n >>= 1) {
    if (n & 1) out *= square;
    square *= square;
  }
  return out;
}

/** To its three first digits, which is how it is written. */
export function rounded(price: number): number {
  let unit = 1;
  while (price / unit >= 1000) unit *= 10;
  return Math.max(1, Math.round(price / unit)) * unit;
}

export const placeAt = (night: number): number => Math.floor((night - 1) / 10) % PLACES.length;
export const placeOf = (night: number): Place => PLACES[placeAt(night)] as Place;

const plus = (state: State, id: NodeId): number => state.ups[id] * (NODES[id].by?.each ?? 0);
const times = (state: State, id: NodeId): number => grown(NODES[id].by?.each ?? 1, state.ups[id]);

const all = (state: State) => 1 + 0.25 * state.perks.tim;
export const mainPower = (state: State): number =>
  times(state, 'ren') * (1 + 0.4 * state.perks.kim) * all(state);
export const towerPower = (state: State): number =>
  times(state, 'tho') * (1 + 0.4 * state.perks.mong) * all(state);

export const armDamage = (state: State, id: ArmId): number => ARMS[id].damage * mainPower(state);
/** Shots a second. */
export const armRate = (state: State, id: ArmId): number =>
  ARMS[id].rate * (1 + plus(state, 'nhanh'));
export const boltsOf = (state: State): number => 1 + state.ups.chum;
export const pierceOf = (state: State): number => state.ups.xuyen;
export const hardChance = (state: State): number => plus(state, 'hiem');
export const stoneReach = (state: State): number => STONE.r * (1 + plus(state, 'tang'));
export const burnOf = (state: State): { share: number; seconds: number } => ({
  share: FLAME.burn * (1 + plus(state, 'dam')),
  seconds: FLAME.seconds * (1 + plus(state, 'dam') / 2),
});
export const jumpsOf = (state: State): number => SPARK.jumps + state.ups.lan;
export const stormSeconds = (state: State): number => STORM.seconds + plus(state, 'manh');
export const stormFill = (state: State): number => 1 + 0.2 * state.perks.duoi;

export const spikeDamage = (state: State): number => SPIKES.dmg * times(state, 'sat') * all(state);
/** What oil and spikes do grows with the smiths' work too. */
export const oilPower = (state: State): number =>
  Math.sqrt(mainPower(state) * towerPower(state)) * (1 + plus(state, 'dam'));
export const waterSlow = (state: State): number => 1 - plus(state, 'sau');
export const buildHp = (state: State, id: BuildId): number => BUILDS[id].hp * times(state, 'nen');

export function onMound(state: State, at: number): boolean {
  return state.lands.some((land) => land.at === at && land.kind === 'go');
}
export const towerHp = (state: State, tower: Tower): number =>
  buildHp(state, tower.kind) * grown(RAISE.hp, tower.lv - 1);
export const towerDamage = (state: State, tower: Tower): number =>
  TOWERS[tower.kind].damage *
  towerPower(state) *
  grown(RAISE.dmg, tower.lv - 1) *
  (onMound(state, tower.at) ? MOUND.dmg : 1);
export const towerRate = (state: State, tower: Tower): number =>
  TOWERS[tower.kind].rate * (1 + plus(state, 'gap'));
export const towerRange = (state: State, kind: TowerId, mound: boolean): number =>
  TOWERS[kind].range * (1 + plus(state, 'xa')) * (mound ? MOUND.range : 1);

export const cityHp = (state: State): number =>
  CITY_HP * times(state, 'thanh') * (1 + 0.5 * state.perks.vay);
export const cityHeal = (state: State): number => plus(state, 'va') * cityHp(state);
/** What a foe takes for each bite at the wall, as a share of the main weapon's blow. */
export const thorns = (state: State): number =>
  state.ups.gai ? 4 * state.ups.gai * mainPower(state) : 0;
export const lootOf = (state: State): number =>
  (1 + plus(state, 'thu')) * (1 + 0.3 * state.perks.bung);
export const bonusOf = (state: State): number => 1 + plus(state, 'kho');
export const luckOf = (state: State): number => plus(state, 'vet');

const steep = (night: number) => grown(STEEP.hp, Math.max(0, night - STEEP.from));
export const foeHp = (kind: number, night: number): number =>
  foeOf(kind).hp * grown(NIGHT.hp, night - 1) * steep(night);
export const foeBite = (kind: number, night: number): number =>
  foeOf(kind).bite * grown(NIGHT.bite, night - 1);
export const foeBounty = (kind: number, night: number): number =>
  foeOf(kind).bounty * grown(NIGHT.bounty, night - 1);

/** Cells a second, before what the ground and the player do to it. */
export const foeSpeed = (kind: number, night: number): number =>
  foeOf(kind).speed * Math.min(HURRY.most, HURRY.base + HURRY.more * night);

export const isLand = (id: BuildId): id is LandId => (LAND_IDS as readonly string[]).includes(id);
export const countOf = (state: State, id: BuildId): number =>
  isLand(id)
    ? state.lands.filter((land) => land.kind === id).length
    : state.towers.filter((tower) => tower.kind === id).length;

const cheaper = (state: State) => (1 - plus(state, 're')) * (1 - 0.1 * state.perks.chan);
/** The price of the `nth` (from 0) thing of a kind. */
export const priceAt = (state: State, id: BuildId, nth: number) =>
  Math.max(1, Math.round(BUILDS[id].cost * grown(BUILDS[id].grow, nth) * cheaper(state)));
export const buildCost = (state: State, id: BuildId): number =>
  priceAt(state, id, countOf(state, id));
export const raiseCost = (state: State, kind: TowerId, lv: number): number =>
  Math.round(BUILDS[kind].cost * RAISE.cost * grown(RAISE.grow, lv - 1) * cheaper(state));
/** What taking one of a kind away brings: just what the last one cost, and its levels. */
export function razeWorth(state: State, id: BuildId, lv = 1): number {
  let sum = priceAt(state, id, countOf(state, id) - 1);
  if (!isLand(id)) for (let i = 1; i < lv; i++) sum += raiseCost(state, id, i);
  return sum;
}
/** How many of a kind may stand at a rank of the upgrade that teaches it. */
export function roomAt(id: NodeId, rank: number): number {
  const { room } = NODES[id];
  return room && rank ? room.first + room.more * (rank - 1) : 0;
}
/** How many of a kind may stand, and how many more there is room for. */
export const mostOf = (state: State, id: BuildId): number =>
  roomAt(BUILDS[id].needs, state.ups[BUILDS[id].needs]);
export const leftOf = (state: State, id: BuildId): number =>
  Math.max(0, mostOf(state, id) - countOf(state, id));
export const canBuild = (state: State, id: BuildId): boolean => state.ups[BUILDS[id].needs] > 0;

export const nodeCost = (state: State, id: NodeId): number =>
  rounded(NODES[id].cost * grown(NODES[id].grow, state.ups[id]));
export const nodeOpen = (state: State, id: NodeId): boolean =>
  NODES[id].needs.every((need) => state.ups[need] > 0);
export const canArm = (state: State, id: ArmId): boolean => id === 'no' || state.ups[id] > 0;

export const perkCost = (state: State, id: PerkId): number =>
  Math.round(PERKS[id].cost * grown(PERKS[id].grow, state.perks[id]));

/** The claws starting over would bring now. */
export function clawsFor(held: number): number {
  if (held < CLAWS.from) return 0;
  const x = (held - CLAWS.from) / CLAWS.per + 1;
  // To the power 1.5, exactly the same everywhere.
  return Math.floor(x * Math.sqrt(x));
}
/** The first night of a new life, and its purse. */
export const firstNight = (state: State): number => 1 + 5 * state.perks.truoc;
export const firstCash = (state: State): number =>
  15 * grown(5, state.perks.cong) +
  (state.perks.truoc ? 60 * grown(NIGHT.bounty * 1.2, 5 * state.perks.truoc) : 0);

export const awayPay = (state: State, seconds: number): number =>
  state.wage * AWAY.share * (Math.min(seconds, AWAY.hours * 3600) / 60);
