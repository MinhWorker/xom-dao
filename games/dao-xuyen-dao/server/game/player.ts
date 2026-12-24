/** A computer player: for the balance simulator, the tests and `?demo&auto`. */

import { beastAt } from './beasts.js';
import { K, UPGRADE_IDS, UPGRADES, type UpgradeId } from './content.js';
import { coreHp, cost, offered, rigCost, rigYield } from './economy.js';
import { at, cellHp, kindAt } from './ground.js';
import type { Dive, Input, State } from './model.js';
import { WIDTH } from './tuning.js';

const PULL: Record<number, number> = {
  [K.oreA]: 1.6,
  [K.oreB]: 4,
  [K.gold]: 6,
  [K.chest]: 7,
  [K.pot]: 3.4,
  [K.oil]: 6,
  [K.relic]: 12,
  [K.cyan]: 2.2,
  [K.pink]: 2.2,
  [K.lime]: 2.2,
  [K.barrel]: 2,
  [K.gas]: 2,
  [K.weak]: 2.4,
  [K.core]: 30,
};

/** Which way to go now: towards what is worth the time around the digger, else down. */
export function steer(dive: Dive): number {
  const { x, y } = dive.digger;
  let best = 0;
  let to: [number, number] = [0, 1];
  for (let dy = -2; dy <= 5; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      const kind = kindAt(dive, x + dx, y + dy);
      const pull = beastAt(dive, x + dx, y + dy) ? 6 : PULL[kind ?? 0];
      if (!pull || (!dx && !dy)) continue;
      const value = pull / (1.2 + Math.abs(dx) * 1.5 + (dy < 0 ? -2.4 : 0.6) * dy);
      if (value > best) {
        best = value;
        to = [dx, dy];
      }
    }
  if (best < 0.75) to = [0, 1];
  const [dx, dy] = to;
  const way = (ax: number, ay: number) => (ay > 0 ? 5 : ay < 0 ? 1 : ax > 0 ? 3 : 7);
  const across = dx !== 0 && (dy === 0 || Math.abs(dx) >= Math.abs(dy));
  const step: [number, number] = across ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  if (kindAt(dive, x + step[0], y + step[1]) === K.lava)
    return way(x + 1 < WIDTH && kindAt(dive, x + 1, y) !== K.lava ? 1 : -1, 0);
  if (kindAt(dive, x + step[0], y + step[1]) === null) return x < 6 ? 3 : 7;
  return way(...step);
}

const wantsBomb = (state: State, dive: Dive) => {
  const { x, y } = dive.digger;
  if (dive.bombs <= 0 || dive.fuses.length) return false;
  let work = 0;
  for (let dy = -1; dy <= 2; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const kind = kindAt(dive, x + dx, y + dy);
      if (kind)
        work +=
          kind === K.core
            ? 4
            : Math.min(6, cellHp(state, y + dy, kind) / cellHp(state, y, K.soil)) -
              (dive.hurt[at(dive, x + dx, y + dy)] ? 0.5 : 0);
    }
  return work > 13 || dive.lamp < 200;
};

export function dig(state: State, dive: Dive): Input[] {
  const inputs: Input[] = [];
  const way = steer(dive);
  if (way !== dive.way) inputs.push({ act: 'go', way });
  if (wantsBomb(state, dive)) inputs.push({ act: 'bomb' });
  return inputs;
}

/** How much more a dive gives for a level, roughly. */
const GAIN: Record<UpgradeId, number> = {
  tool: 0.3,
  pace: 0.13,
  lamp: 0.16,
  streak: 0.12,
  price: 0.18,
  bomb: 0.2,
  blast: 0.1,
  luck: 0.13,
  mole: 0.3,
  claw: 0.12,
};

/** What to buy at the camp, one thing at a time; `null` to go down again. */
export function shop(state: State): Input | null {
  const perDive = Math.max(8, state.tale?.cash ?? 0);
  let best: { input: Input; value: number; price: number } | null = null;
  const offer = (input: Input, gain: number, price: number) => {
    const value = gain / price;
    if (!best || value > best.value) best = { input, value, price };
  };
  for (const id of UPGRADE_IDS)
    if (offered(state, id) && state.ups[id] < UPGRADES[id].max)
      offer({ act: 'buy', id }, GAIN[id] * perDive, cost(state, id));
  state.rigs.forEach((level, layer) => {
    if (layer >= state.reached || level >= 25) return;
    const more = rigYield(state, layer, level + 1) - rigYield(state, layer, level);
    offer({ act: 'rig', layer }, more * 45, rigCost(layer, level));
  });
  const found = best as { input: Input; price: number } | null;
  return found && found.price <= state.cash ? found.input : null;
}

/** The layer to go down from: the deepest where soil still breaks in a few strikes. */
export function station(state: State, strength: number): number {
  let from = state.reached;
  while (from > 0 && from < 7 && cellHp(state, 0, 0) >= 0) {
    const soil = cellHp(state, [0, 15, 32, 50, 70, 90, 110, 130][from] ?? 0, K.soil);
    if (soil <= strength * 5) break;
    from--;
  }
  return from;
}

export const coreShare = (state: State) => state.core / coreHp(state);
