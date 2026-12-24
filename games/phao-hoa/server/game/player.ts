/** A computer player: aims where the sky is thick and buys what it can. */
import { RELIC_IDS, UPGRADE_IDS, UPGRADES, type UpgradeId } from './content.js';
import { jointAt } from './dragon.js';
import { type Dragon, FINE, type Input, type State } from './model.js';
import { isEve, mostLights } from './rules.js';
import { canBuy, costOf, isOpen, level, skySize } from './tuning.js';

/** The best of `tries` points to light, by how many shells are around. */
export function aim(state: State, tries: number, rnd: () => number = Math.random) {
  const { w, h } = skySize(state.place, state.tall);
  let best = { x: w / 2, y: h / 2 };
  let most = -1;
  for (let i = 0; i < tries; i++) {
    const [x, y] = [rnd() * w, rnd() * h];
    let sum = 0;
    for (const s of state.shells) {
      if (s.fuse) continue;
      const d = Math.hypot(s.x / FINE - x, s.y / FINE - y);
      sum += d < 130 ? 1 : d < 260 ? 0.4 : 0;
    }
    state.dragon?.body.forEach((joint, j) => {
      const [jx, jy] = jointAt(state.dragon as Dragon, j, 5);
      if (Math.hypot(jx - x, jy - y) < 130) sum += joint.ate >= 0 ? 3 : 0.8;
    });
    if (sum > most) {
      most = sum;
      best = { x: Math.round(x), y: Math.round(y) };
    }
  }
  return best;
}

/** The dragon's tail is in the sky too. */
function isHere(state: State, dragon: Dragon) {
  const [x] = jointAt(dragon, dragon.body.length - 1);
  return x > 0 && x < skySize(state.place, state.tall).w;
}

/** What it does next, if anything; call it every few ticks. */
export function decide(state: State, tries = 12, tall = false, rnd?: () => number): Input[] {
  switch (state.phase) {
    case 'ready':
      if (state.dragon && !isHere(state, state.dragon)) return [];
      return [{ act: 'fire', ...aim(state, tries, rnd) }];
    case 'fire': {
      const calm = state.burning < 8 && !state.flights.length;
      const full = isEve(state) && state.lights >= mostLights(state);
      return state.lights > 0 && (state.shells.length || state.dragon) && (calm || full)
        ? [{ act: 'fire', ...aim(state, tries, rnd) }]
        : [];
    }
    case 'pick':
      return [{ act: 'pick', id: state.offer[0] ?? RELIC_IDS[0] }];
    case 'shop': {
      const id = [wish(state, false), wish(state, true)].find((one) => one && canBuy(state, one));
      return id ? [{ act: 'buy', id }] : [{ act: 'night', tall }];
    }
  }
}

/** The cheapest thing for sale on one of the benches, new kinds and skills somewhat before the rest. */
export function wish(state: State, drone: boolean): UpgradeId | null {
  const price = (id: UpgradeId) => costOf(state, id) * (level(state, id) === 0 ? 0.6 : 1);
  return (
    UPGRADE_IDS.filter(
      (id) =>
        !!UPGRADES[id].drone === drone && isOpen(state, id) && level(state, id) < UPGRADES[id].max,
    ).sort((a, b) => price(a) - price(b))[0] ?? null
  );
}
