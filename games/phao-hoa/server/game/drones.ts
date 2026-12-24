/** The player's own drones: they hover until fire touches one, which then carries it to dark places. */
import { randomInt } from '@xomdao/solo';
import { touches } from './fire.js';
import { type Drone, FINE, type Fire, type State, TICK_RATE } from './model.js';
import { MARGIN } from './sky.js';
import { DRIFT, level, skySize } from './tuning.js';

/** Units a tick when it carries fire. */
const FAST = 15;
/** How near a drone fire has to come. */
const WIDE = 24;
/** Ticks between two drops of fire. */
export const DROP = 7;

export const carryTicks = (state: State) => TICK_RATE + level(state, 'pin') * 12;

export function launchDrone(state: State): Drone {
  const { w, h } = skySize(state.place, state.tall);
  const inside = (size: number) => MARGIN * 2 + randomInt(state, size - MARGIN * 4);
  return {
    id: state.nextId++,
    x: inside(w) * FINE,
    y: inside(h) * FINE,
    vx: randomInt(state, 2) ? DRIFT : -DRIFT,
    vy: randomInt(state, DRIFT + 1) - Math.floor(DRIFT / 2),
    fuse: 0,
    left: 0,
    by: -1,
  };
}

/** Moves the drones a tick; gives those that drop fire now. */
export function flyDrones(state: State): Drone[] {
  const { w, h } = skySize(state.place, state.tall);
  const drops: Drone[] = [];
  const spent = new Set<Drone>();
  for (const drone of state.drones) {
    if (drone.fuse > 0 && --drone.fuse === 0) {
      drone.left = carryTicks(state);
      head(state, drone);
    }
    if (drone.left > 0) {
      drone.left--;
      if (drone.left % DROP === 0) {
        drops.push(drone);
        head(state, drone);
      }
      if (drone.left === 0) spent.add(drone);
    }
    drone.x += drone.vx;
    drone.y += drone.vy;
    const edge = MARGIN * 1.5 * FINE;
    if ((drone.x < edge && drone.vx < 0) || (drone.x > w * FINE - edge && drone.vx > 0))
      drone.vx = -drone.vx;
    if ((drone.y < edge && drone.vy < 0) || (drone.y > h * FINE - edge && drone.vy > 0))
      drone.vy = -drone.vy;
  }
  if (spent.size) state.drones = state.drones.filter((drone) => !spent.has(drone));
  return drops;
}

/** Turns towards the nearest shell that nothing is about to light. */
function head(state: State, drone: Drone) {
  let least = Number.MAX_SAFE_INTEGER;
  let [tx, ty] = [drone.vx, drone.vy];
  for (const s of state.shells) {
    if (s.fuse) continue;
    const dx = (s.x - drone.x) / FINE;
    const dy = (s.y - drone.y) / FINE;
    const d = dx * dx + dy * dy;
    if (d >= least || d < 100) continue;
    least = d;
    [tx, ty] = [dx, dy];
  }
  const long = Math.sqrt(tx * tx + ty * ty) || 1;
  drone.vx = Math.round((tx / long) * FAST * FINE);
  drone.vy = Math.round((ty / long) * FAST * FINE);
}

/** Works out which drones a fire will reach, and when. */
export function kindle(state: State, fire: Fire, paths: readonly (readonly [number, number])[]) {
  for (const drone of state.drones) {
    if (drone.left) continue;
    const mark = {
      x: drone.x / FINE,
      y: drone.y / FINE,
      vx: drone.vx / FINE,
      vy: drone.vy / FINE,
    };
    const t = touches(fire, paths, mark, WIDE);
    if (!t || (drone.fuse && drone.fuse <= t)) continue;
    drone.fuse = t;
    drone.by = fire.k;
  }
}
