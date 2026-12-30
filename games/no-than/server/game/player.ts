/** A computer player, for the simulator, demos and pictures. */
import {
  ARM_IDS,
  BUILD_IDS,
  BUILDS,
  type BuildId,
  foeOf,
  NODE_IDS,
  NODES,
  type NodeId,
  PERK_IDS,
  PERKS,
} from './content.js';
import { cellOf, plotFree } from './field.js';
import { flies } from './harm.js';
import { BOW, FINE, type FoeState, H, type Input, type State, W } from './model.js';
import { nightOf } from './nights.js';
import {
  armDamage,
  armRate,
  boltsOf,
  buildCost,
  canArm,
  clawsFor,
  jumpsOf,
  leftOf,
  mostOf,
  nodeCost,
  nodeOpen,
  perkCost,
  placeOf,
  raiseCost,
  stoneReach,
} from './power.js';
import { BOLT, RAISE, STONE } from './tuning.js';

/** Aims at who will reach the wall first, a little ahead of it. Asked a few times a second. */
export function aimAt(state: State): Input[] {
  let first: FoeState | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const foe of state.foes) {
    if (foe.x > W - 0.5 || (state.arm === 'da' && flies(foe))) continue;
    const time = (foe.x - 3) / foeOf(foe.k).speed - (foeOf(foe.k).skill ? 4 : 0);
    if (time < least) {
      least = time;
      first = foe;
    }
  }
  const inputs: Input[] = [];
  if (state.charge >= 1 && state.foes.length > 5) inputs.push({ act: 'storm' });
  if (!first) return inputs;
  const far = Math.sqrt((first.x - BOW.x) ** 2 + (first.y - BOW.y) ** 2);
  const ticks =
    state.arm === 'da'
      ? STONE.flight + far * STONE.perCell
      : state.arm === 'no'
        ? far / BOLT.speed
        : 0;
  const ahead = first.slow || first.x < 3.8 ? 0 : (foeOf(first.k).speed / 30) * ticks;
  const fine = (v: number, most: number) => Math.round(Math.max(0, Math.min(most, v)) * FINE);
  inputs.push({ act: 'aim', x: fine(first.x - ahead, W), y: fine(first.y, H) });
  return inputs;
}

/** The weapon that should do most against tonight's horde. */
function bestArm(state: State): Input | null {
  const { groups } = nightOf(state.night);
  const worth = (id: (typeof ARM_IDS)[number]) => {
    const power = armDamage(state, id) * armRate(state, id);
    let sum = 0;
    for (const { kind, count } of groups) {
      const { hp, takes, gait } = foeOf(kind);
      const harm = { no: 'ten', da: 'da', lua: 'lua', set: 'set' } as const;
      const crowd = Math.min(3, 1 + count / 12);
      const many =
        id === 'no'
          ? Math.min(crowd + 0.5, boltsOf(state) * 0.7 + 0.3) + state.ups.xuyen * 0.25
          : id === 'da'
            ? gait === 'fly'
              ? 0
              : stoneReach(state) * crowd * 0.5
            : id === 'lua'
              ? crowd * 0.55
              : Math.min(crowd, jumpsOf(state)) * 0.8;
      sum += (hp * count) / Math.max(0.05, many * (takes?.[harm[id]] ?? 1));
    }
    return power / sum;
  };
  const id = ARM_IDS.filter((arm) => canArm(state, arm)).sort((a, b) => worth(b) - worth(a))[0];
  return id && id !== state.arm ? { act: 'arm', id } : null;
}

/** Where a good player puts things: a wall with two gaps, water and spikes in the gaps, towers behind. */
const SPOTS: Record<BuildId, [number, number][]> = {
  choi: [
    [6, 4],
    [6, 7],
    [6, 2],
    [6, 9],
    [5, 5],
    [5, 6],
  ],
  coi: [
    [5, 3],
    [5, 8],
    [5, 1],
    [5, 10],
  ],
  be: [
    [10, 4],
    [10, 7],
    [10, 5],
    [10, 6],
  ],
  chieng: [
    [9, 4],
    [9, 7],
    [8, 3],
    [8, 8],
  ],
  voi: [
    [4, 5],
    [4, 6],
    [4, 3],
  ],
  go: [],
  luy: [0, 1, 2, 3, 8, 9, 10, 11, 4, 7].map((y) => [11, y]),
  hao: [5, 6].flatMap((y) => [12, 13, 14, 15].map((x): [number, number] => [x, y])),
  chong: [5, 6].flatMap((y) => [11, 10, 9].map((x): [number, number] => [x, y])),
  dau: [5, 6].flatMap((y) => [16, 17, 18].map((x): [number, number] => [x, y])),
};
const LIKES: Partial<Record<(typeof NODE_IDS)[number], number>> = {
  ...{ ren: 0.55, tho: 0.7, choi: 0.5, thanh: 1, luy: 1.4, nhanh: 0.7, thu: 0.8, chum: 0.5 },
  ...{ re: 2, nen: 1.8, gai: 2, xa: 1.5, vet: 1.3, kho: 1.2, da: 1, set: 0.8, than: 0.7 },
};

/** Whether a node would only make room for more than this player ever builds. */
const spare = (state: State, id: NodeId): boolean =>
  BUILD_IDS.some(
    (it) => BUILDS[it].needs === id && mostOf(state, it) >= SPOTS[it].length && state.ups[id] > 0,
  );

/** One thing to do by day; `night` once nothing is worth its price. */
export function plan(state: State): Input {
  if (state.claws) {
    const perk = PERK_IDS.filter(
      (id) => state.perks[id] < PERKS[id].max && perkCost(state, id) <= state.claws,
    ).sort((a, b) => perkCost(state, a) - perkCost(state, b) || state.perks[a] - state.perks[b])[0];
    if (perk) return { act: 'perk', id: perk };
  }
  const wishes: { cost: number; price: number; input: Input }[] = [];
  const wish = (cost: number, like: number, input: Input) =>
    wishes.push({ cost, price: cost * like, input });
  for (const id of NODE_IDS)
    if (state.ups[id] < NODES[id].max && nodeOpen(state, id) && !spare(state, id))
      wish(nodeCost(state, id), LIKES[id] ?? 1, { act: 'buy', id });
  const place = placeOf(state.night);
  for (const id of BUILD_IDS) {
    if (!leftOf(state, id)) continue;
    const spot = SPOTS[id].find(([x, y]) => {
      const at = cellOf(x, y);
      return (
        plotFree(place, at) &&
        !state.lands.some((it) => it.at === at) &&
        !state.towers.some((it) => it.at === at)
      );
    });
    if (spot) wish(buildCost(state, id), 0.6, { act: 'build', id, at: [cellOf(...spot)] });
  }
  for (const { at, kind, lv } of state.towers)
    if (lv < RAISE.most) wish(raiseCost(state, kind, lv), 1, { act: 'raise', at });
  wishes.sort((a, b) => a.price - b.price);
  const best = wishes[0];
  if (best && best.cost <= state.cash) return best.input;
  return bestArm(state) ?? { act: 'night' };
}

/** Whether a new life is worth it: stuck, and it brings a good few claws more. */
export const tired = (state: State, falls: number): boolean =>
  falls >= 3 && clawsFor(state.held) >= Math.max(2, state.clawed * 0.35);
