/**
 * The dragon of drones. Its head hunts shells and its body follows along the very same path. The path is
 * laid `AHEAD` ticks before the head gets there, so that where each joint will be is known when a fire
 * works out what it will touch (`strike`).
 */
import { cos, random, sin } from '@xomdao/solo';
import { touchesPath } from './fire.js';
import { type Dragon, FINE, type Fire, type Joint, type Shell, type State } from './model.js';
import { dragonSize, skySize } from './tuning.js';

/** Longer than any fire lives. */
export const AHEAD = 60;
/** Ticks between two joints, and the way it makes in one. */
export const GAP = 5;
const SPEED = 6.6;
/** How near a joint fire has to come, and how near a shell its mouth. */
const WIDE = 27;
const MOUTH = 52;
/** How fast it can turn, in radians a tick, and the sway of its neck. */
const TURN = 0.075;
/** Ticks between two bites. */
const CHEW = 34;
/** Ticks between two breaths of water, how far it gets, and from which size of dragon on. */
const SPIT = 170;
export const SPLASH = 270;
const SPITS_FROM = 5;
/** Ticks a joint cannot be hurt again after a hit. */
export const STUNNED = 9;

/** Comes in from the side, its whole body still outside. */
export function summon(state: State): Dragon {
  const { w, h } = skySize(state.place, state.tall);
  const { joints, hp, need, size } = dragonSize(state);
  const right = random(state) < 0.5;
  const y = Math.round(h * (0.25 + random(state) * 0.4));
  const path: number[] = [];
  const points = (joints + 2) * GAP + 1;
  for (let i = 0; i < points; i++) {
    const before = Math.round((points - i) * SPEED * size + 40);
    path.push(right ? w + before : -before, y);
  }
  const dragon: Dragon = {
    size,
    body: Array.from({ length: joints }, (_, i) => ({
      hp,
      ate: -1,
      gold: false,
      lag: i * GAP,
      fuse: 0,
      by: -1,
      safe: 0,
    })),
    path,
    hx: right ? -1024 : 1024,
    hy: 0,
    tx: w / 2,
    ty: h / 2,
    hunt: 0,
    chew: CHEW,
    spit: SPIT,
    down: 0,
    need,
    falls: false,
  };
  for (let i = 0; i < AHEAD; i++) plan(state, dragon);
  return dragon;
}

/** Where on the path the head is now. */
const head = (dragon: Dragon) => dragon.path.length / 2 - 1 - AHEAD;

/** Where a joint is `t` ticks from now: it closes up to its place behind the ones before it. */
export function jointAt(dragon: Dragon, i: number, t = 0): [number, number] {
  const lag = Math.max(i * GAP, (dragon.body[i] as Joint).lag - t);
  const at = Math.max(0, head(dragon) + t - lag) * 2;
  return [dragon.path[at] ?? 0, dragon.path[at + 1] ?? 0];
}

/** Lays the path one tick on, towards what the dragon hunts. */
function plan(state: State, dragon: Dragon) {
  const { path } = dragon;
  const x = path.at(-2) ?? 0;
  const y = path.at(-1) ?? 0;
  let dx = dragon.tx - x;
  let dy = dragon.ty - y;
  if (--dragon.hunt <= 0 || dx * dx + dy * dy < 900 * dragon.size) {
    seek(state, dragon, x, y);
    dx = dragon.tx - x;
    dy = dragon.ty - y;
  }
  const long = Math.sqrt(dx * dx + dy * dy) || 1;
  // A slow sway bends the way to the prey, the more the farther it is.
  const sway = sin(dragon.hunt * 0.11) * Math.min(1, long / (420 * dragon.size)) * 0.75;
  const [c, s] = [cos(sway), sin(sway)];
  const [wx, wy] = [(dx * c - dy * s) / long, (dx * s + dy * c) / long];
  const [hx, hy] = [dragon.hx / 1024, dragon.hy / 1024];
  const cross = hx * wy - hy * wx;
  const straight = hx * wx + hy * wy;
  const turn = straight < 0 ? (cross < 0 ? -TURN : TURN) : Math.max(-TURN, Math.min(TURN, cross));
  const [tc, ts] = [cos(turn), sin(turn)];
  const [nx, ny] = [hx * tc - hy * ts, hx * ts + hy * tc];
  const norm = Math.sqrt(nx * nx + ny * ny);
  dragon.hx = Math.round((nx / norm) * 1024);
  dragon.hy = Math.round((ny / norm) * 1024);
  path.push(
    Math.round((x + (dragon.hx / 1024) * SPEED * dragon.size) * 8) / 8,
    Math.round((y + (dragon.hy / 1024) * SPEED * dragon.size) * 8) / 8,
  );
}

/** Picks the next shell to swallow, golden ones first; with none, or no room for one, it roams. */
function seek(state: State, dragon: Dragon, x: number, y: number) {
  const { w, h } = skySize(state.place, state.tall);
  let best: Shell | null = null;
  let least = Number.MAX_SAFE_INTEGER;
  if (dragon.body.some((joint, i) => i > 0 && joint.ate < 0) && !dragon.falls)
    for (const s of state.shells) {
      if (s.fuse) continue;
      const dx = s.x / FINE - x;
      const dy = s.y / FINE - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      // It cannot turn on the spot.
      const front = (dx * dragon.hx + dy * dragon.hy) / 1024;
      if (d < 180 * dragon.size && front < d * 0.7) continue;
      const cost = (d - front * 0.5) * (s.gold ? 0.4 : 1);
      if (cost >= least) continue;
      least = cost;
      best = s;
    }
  dragon.tx = best ? Math.round(best.x / FINE) : Math.round(w * (0.1 + random(state) * 0.8));
  dragon.ty = best ? Math.round(best.y / FINE) : Math.round(h * (0.12 + random(state) * 0.76));
  dragon.hunt = 80;
}

/** Flies on a tick. */
export function glide(state: State, dragon: Dragon) {
  plan(state, dragon);
  dragon.body.forEach((joint, i) => {
    if (joint.lag > i * GAP) joint.lag--;
    if (joint.safe > 0) joint.safe--;
  });
  const keep = (Math.max(...dragon.body.map(({ lag }) => lag), 0) + AHEAD + 2) * 2;
  if (dragon.path.length > keep) dragon.path.splice(0, dragon.path.length - keep);
}

/** What its mouth closes on this tick, taken out of the sky and into its body. */
export function bite(state: State, dragon: Dragon): Shell | null {
  if (dragon.chew > 0) dragon.chew--;
  if (dragon.chew > 0 || dragon.falls) return null;
  const empty = dragon.body.find((joint, i) => i > 0 && joint.ate < 0);
  if (!empty) return null;
  const [x, y] = jointAt(dragon, 0);
  const prey = state.shells.find((s) => {
    if (s.fuse || s.safe) return false;
    const dx = s.x / FINE - x;
    const dy = s.y / FINE - y;
    return dx * dx + dy * dy < (MOUTH * dragon.size) ** 2;
  });
  if (!prey) return null;
  empty.ate = prey.k;
  empty.gold = prey.gold;
  dragon.chew = CHEW;
  state.shells = state.shells.filter((s) => s !== prey);
  return prey;
}

/** Whether it blows water this tick; what is in front of its mouth gets damp. */
export function spit(state: State, dragon: Dragon): boolean {
  if (dragon.falls || state.place + state.slain < SPITS_FROM || --dragon.spit > 0) return false;
  dragon.spit = SPIT;
  if (state.relics.includes('troi-kho')) return true;
  const [x, y] = jointAt(dragon, 0);
  const at = head(dragon) * 2;
  const [bx, by] = [(dragon.path[at + 2] ?? x) - x, (dragon.path[at + 3] ?? y) - y];
  const size = Math.sqrt(bx * bx + by * by) || 1;
  for (const s of state.shells) {
    if (s.fuse || s.wet) continue;
    const dx = s.x / FINE - x;
    const dy = s.y / FINE - y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < SPLASH * dragon.size && (dx * bx + dy * by) / (d * size) > 0.75) s.wet = 1;
  }
  return true;
}

/** Works out which joints a fire will hit, and when. */
export function strike(dragon: Dragon, fire: Fire, paths: readonly (readonly [number, number])[]) {
  if (dragon.falls) return;
  const wide = WIDE * dragon.size;
  const reach = fire.far + Math.max(fire.pop, wide) + SPEED * dragon.size * fire.life;
  dragon.body.forEach((joint, i) => {
    const [x, y] = jointAt(dragon, i);
    const [dx, dy] = [x - fire.x, y - fire.y];
    if (Math.abs(dx) > reach || dy < -reach || dy > reach + fire.fall) return;
    const t = touchesPath(
      fire,
      paths,
      (tick, out) => {
        [out[0], out[1]] = jointAt(dragon, i, tick);
      },
      wide,
    );
    if (!t || t <= joint.safe || (joint.fuse && joint.fuse <= t)) return;
    joint.fuse = t;
    joint.by = fire.k;
  });
}
