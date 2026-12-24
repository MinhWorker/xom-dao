/** A computer player: aims where the sky is thick and buys what it can. */
import { RELIC_IDS, UPGRADE_IDS, UPGRADES, type UpgradeId } from './content.js';
import { FINE, type Input, type State } from './model.js';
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
    if (sum > most) {
      most = sum;
      best = { x: Math.round(x), y: Math.round(y) };
    }
  }
  return best;
}

/** What it does next, if anything; call it every few ticks. */
export function decide(state: State, tries = 12, tall = false): Input[] {
  switch (state.phase) {
    case 'ready':
      return [{ act: 'fire', ...aim(state, tries) }];
    case 'fire': {
      const calm = state.burning < 8 && !state.flights.length;
      const full = isEve(state) && state.lights >= mostLights(state);
      return state.lights > 0 && state.shells.length && (calm || full)
        ? [{ act: 'fire', ...aim(state, tries) }]
        : [];
    }
    case 'pick':
      return [{ act: 'pick', id: state.offer[0] ?? RELIC_IDS[0] }];
    case 'shop': {
      const id = wish(state);
      return id && canBuy(state, id) ? [{ act: 'buy', id }] : [{ act: 'night', tall }];
    }
  }
}

/** The cheapest thing for sale, new kinds and skills somewhat before the rest. */
export function wish(state: State): UpgradeId | null {
  const price = (id: UpgradeId) => costOf(state, id) * (level(state, id) === 0 ? 0.6 : 1);
  return (
    UPGRADE_IDS.filter((id) => isOpen(state, id) && level(state, id) < UPGRADES[id].max).sort(
      (a, b) => price(a) - price(b),
    )[0] ?? null
  );
}
