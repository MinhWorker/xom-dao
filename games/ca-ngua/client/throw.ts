/**
 * A throw of the die, worked out as a small physics simulation before it is shown: a rounded cube
 * falls on the drum, bounces, tumbles and comes to rest. Which face ends up on top is not chosen
 * by the simulation: the die is turned in its own frame so that the value rolled is the one there.
 */
import { Quaternion, Vector3 } from 'three';

/** The die's width, and the drum's radius it must stay on. */
export const DIE = 0.96;
export const DRUM_R = 2.3;

const HALF = DIE / 2;
const ROUND = 0.12;
const INNER = HALF - ROUND;
const GRAVITY = 62;
const BOUNCE = 0.38;
const GRIP = 0.32;
const INERTIA = (DIE * DIE) / 6;
const STEP = 1 / 240;
/** A throw lasts at most this long (ms), and at least `SHORTEST`. */
export const LONGEST = 1150;
const SHORTEST = 720;

const UP = new Vector3(0, 1, 0);
/** Which way each value faces on the die at rest in its own frame. */
export const FACES: Record<number, Vector3> = {
  1: new Vector3(0, 1, 0),
  6: new Vector3(0, -1, 0),
  2: new Vector3(1, 0, 0),
  5: new Vector3(-1, 0, 0),
  3: new Vector3(0, 0, 1),
  4: new Vector3(0, 0, -1),
};

const CORNERS = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z).multiplyScalar(INNER))),
);

/** The die's turn that shows `value` on top, spun `yaw` about the vertical. */
export const faceUp = (value: number, yaw: number) =>
  new Quaternion()
    .setFromAxisAngle(UP, yaw)
    .multiply(new Quaternion().setFromUnitVectors(FACES[value] as Vector3, UP));

export interface Throw {
  ms: number;
  /** When it strikes the drum, how hard (0 to 1) and where. */
  hits: { ms: number; power: number; x: number; z: number }[];
  /** Puts the die where it is `ms` into the throw, from the middle of the drum's face. */
  at(ms: number, place: Vector3, turn: Quaternion): void;
}

/** One try: every place and turn, or null when it leaves the drum or takes too long. */
function attempt(from: Vector3, random: () => number) {
  const place = from.clone();
  const turn = new Quaternion()
    .set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5)
    .normalize();
  const goal = new Vector3((random() - 0.5) * 1.2, 0, (random() - 0.5) * 1.2);
  const speed = goal.sub(from).multiplyScalar(2.1 + random() * 0.9);
  speed.y = -3 - random() * 4;
  const spin = new Vector3(-speed.z, 0, speed.x)
    .cross(UP)
    .cross(UP)
    .multiplyScalar(-1.6 - random());
  spin.add(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(14));

  const path: number[] = [];
  const hits: Throw['hits'] = [];
  const arm = new Vector3();
  const touch = new Vector3();
  const moving = new Vector3();
  const push = new Vector3();
  const roll = new Quaternion();
  let still = 0;
  const strike = (at: Vector3, impulse: Vector3) => {
    speed.add(impulse);
    spin.addScaledVector(touch.crossVectors(at, impulse), 1 / INERTIA);
  };
  for (let step = 0; step * STEP * 1000 < LONGEST; step++) {
    if (step % 2 === 0) path.push(...place.toArray(), ...turn.toArray());
    speed.y -= GRAVITY * STEP;
    place.addScaledVector(speed, STEP);
    roll.set(spin.x, spin.y, spin.z, 0).multiply(turn);
    turn.x += roll.x * STEP * 0.5;
    turn.y += roll.y * STEP * 0.5;
    turn.z += roll.z * STEP * 0.5;
    turn.w += roll.w * STEP * 0.5;
    turn.normalize();
    let sunk = 0;
    let landed = 0;
    for (const corner of CORNERS) {
      arm.copy(corner).applyQuaternion(turn);
      const deep = ROUND - (place.y + arm.y);
      if (deep <= 0) continue;
      sunk = Math.max(sunk, deep);
      if (Math.hypot(place.x + arm.x, place.z + arm.z) > DRUM_R - 0.25) return null;
      arm.y -= ROUND;
      moving.crossVectors(spin, arm).add(speed);
      const down = -moving.y;
      if (down <= 0) continue;
      landed = Math.max(landed, down);
      const weight = 1 + (arm.x * arm.x + arm.z * arm.z) / INERTIA;
      const j = ((1 + (down > 2.2 ? BOUNCE : 0)) * down) / weight;
      strike(arm, push.set(0, j, 0));
      moving.crossVectors(spin, arm).add(speed);
      moving.y = 0;
      const slip = moving.length();
      if (slip > 1e-4) {
        const most = slip / (1 + arm.lengthSq() / INERTIA);
        strike(arm, push.copy(moving).multiplyScalar(-Math.min(GRIP * j, most) / slip));
      }
    }
    place.y += sunk * 0.6;
    if (landed > 2.2) {
      const ms = step * STEP * 1000;
      const last = hits[hits.length - 1];
      const power = Math.min(1, landed / 20);
      if (!last || ms - last.ms > 45) hits.push({ ms, power, x: place.x, z: place.z });
      else last.power = Math.max(last.power, power);
    }
    if (sunk) {
      speed.multiplyScalar(0.985);
      spin.multiplyScalar(0.975);
    }
    still = speed.length() < 0.7 && spin.length() < 0.9 && place.y < HALF + 0.03 ? still + 1 : 0;
    if (still > 8) return { path, hits, turn, ms: step * STEP * 1000 };
  }
  return null;
}

/** A throw from `from` (over the drum, measured from the middle of its face) that shows `value`. */
export function throwDie(value: number, from: Vector3, random: () => number): Throw {
  let made: ReturnType<typeof attempt> = null;
  for (let i = 0; i < 240; i++) {
    const tried = attempt(from, random);
    if (!tried) continue;
    made = tried;
    if (tried.ms > SHORTEST && tried.hits.length > 1) break;
  }
  if (!made) return drop(value, from, random() * Math.PI * 2);
  const { path, hits, turn: rest, ms } = made;
  // The face on top at rest, in the die's own frame; the die is turned so `value` is there.
  const own = UP.clone().applyQuaternion(rest.clone().invert());
  const top = Object.values(FACES).reduce((a, b) => (b.dot(own) > a.dot(own) ? b : a));
  const relabel = new Quaternion().setFromUnitVectors(FACES[value] as Vector3, top);
  // The last of the way to lying quite flat.
  const flat = new Quaternion()
    .setFromUnitVectors(top.clone().applyQuaternion(rest), UP)
    .multiply(rest);
  const count = path.length / 7;
  const a = new Quaternion();
  const b = new Quaternion();
  const next = new Vector3();
  return {
    ms,
    hits,
    at(t, place, turn) {
      const k = Math.min(count - 1, Math.max(0, t / (STEP * 2000)));
      const i = Math.min(count - 2, Math.floor(k));
      place.fromArray(path, i * 7).lerp(next.fromArray(path, i * 7 + 7), k - i);
      turn.slerpQuaternions(a.fromArray(path, i * 7 + 3), b.fromArray(path, i * 7 + 10), k - i);
      const settle = Math.min(1, Math.max(0, 1 - (ms - t) / 90));
      if (settle > 0) {
        turn.slerp(flat, settle);
        place.y += (HALF - place.y) * settle;
      }
      turn.multiply(relabel);
    },
  };
}

/** A plain fall, should no throw work out. */
function drop(value: number, from: Vector3, yaw: number): Throw {
  const rest = faceUp(value, yaw);
  const spin = new Quaternion();
  const axis = new Vector3(1, 0, 0);
  return {
    ms: 500,
    hits: [{ ms: 400, power: 0.8, x: 0, z: 0 }],
    at(t, place, turn) {
      const k = Math.min(1, t / 400);
      place.set(from.x * (1 - k), HALF + (from.y - HALF) * (1 - k * k), from.z * (1 - k));
      turn.copy(spin.setFromAxisAngle(axis, (1 - k) * 5)).multiply(rest);
    },
  };
}
