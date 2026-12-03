/** The pond's rules as pure functions over the State: casting, pulling and one tick of time. */
import type { Rng } from '@xomdao/sdk';
import {
  ATTRACT,
  FISH_KINDS,
  type Fish,
  type FishKind,
  FLEE_TICKS,
  FLY_TICKS,
  JUNK_AFTER,
  jettyOf,
  KINDS,
  type Kind,
  type Line,
  MAX_FISH,
  NIBBLE_AT,
  onWater,
  POND,
  REACH,
  REEL_TICKS,
  type State,
  TICK_RATE,
} from './model.js';

const DT = 1 / TICK_RATE;
const emptyBag = (): Record<Kind, number> => ({ gold: 0, carp: 0, perch: 0, fry: 0, sandal: 0 });

/** A spot on the water, `margin` in from the bank. */
function spotOnWater(rng: Rng, margin: number) {
  const a = rng() * Math.PI * 2;
  const r = Math.sqrt(rng());
  return { x: Math.cos(a) * r * (POND.rx - margin), z: Math.sin(a) * r * (POND.rz - margin) };
}

function kindFor(roll: number): FishKind {
  let left = roll * FISH_KINDS.reduce((s, k) => s + KINDS[k].weight, 0);
  for (const k of FISH_KINDS) {
    if (left < KINDS[k].weight) return k;
    left -= KINDS[k].weight;
  }
  return 'fry';
}

function addFish(state: State, rng: Rng) {
  const at = spotOnWater(rng, 0.8);
  const to = spotOnWater(rng, 0.8);
  state.fish.push({
    id: state.nextId++,
    kind: kindFor(rng()),
    x: at.x,
    z: at.z,
    tx: to.x,
    tz: to.z,
    dir: Math.atan2(to.z - at.z, to.x - at.x),
    mode: 'swim',
    of: -1,
    t: 0,
  });
}

export function newPond(players: number, seconds: number, rng: Rng): State {
  const state: State = {
    length: seconds * TICK_RATE,
    fish: [],
    lines: Array.from(
      { length: players },
      (_, seat): Line => ({
        seat,
        phase: 'idle',
        x: 0,
        z: 0,
        t: 0,
        fish: -1,
        catch: null,
        caughtAt: -1,
        missAt: -1,
        points: 0,
        bag: emptyBag(),
      }),
    ),
    nextId: 0,
    spawn: 0,
  };
  for (let i = 0; i < 6; i++) addFish(state, rng);
  return state;
}

export const copyState = (s: State): State => ({
  ...s,
  fish: s.fish.map((f) => ({ ...f })),
  lines: s.lines.map((l) => ({ ...l, bag: { ...l.bag } })),
});

/** Where a cast at (x, z) from seat `seat` lands: within reach and on the water. */
export function landing(seat: number, count: number, x: number, z: number) {
  const jetty = jettyOf(seat, count);
  let dx = x - jetty.x;
  let dz = z - jetty.z;
  const d = Math.hypot(dx, dz);
  if (d > REACH) {
    dx *= REACH / d;
    dz *= REACH / d;
  }
  let lx = jetty.x + dx;
  let lz = jetty.z + dz;
  for (let i = 0; i < 40 && !onWater(lx, lz, 0.3); i++) {
    lx *= 0.95;
    lz *= 0.95;
  }
  return { x: lx, z: lz };
}

/** A fish leaves its float and swims off fast, away from it. */
function scare(fish: Fish, from: { x: number; z: number }) {
  fish.mode = 'flee';
  fish.of = -1;
  fish.t = FLEE_TICKS;
  const a = Math.atan2(fish.z - from.z, fish.x - from.x);
  let tx = fish.x + Math.cos(a) * 4;
  let tz = fish.z + Math.sin(a) * 4;
  for (let i = 0; i < 40 && !onWater(tx, tz, 0.8); i++) {
    tx *= 0.9;
    tz *= 0.9;
  }
  fish.tx = tx;
  fish.tz = tz;
}

/** The player casts towards (x, z); only with the line in. */
export function cast(state: State, seat: number, x: number, z: number) {
  const line = state.lines[seat];
  if (line?.phase !== 'idle') return;
  const at = landing(seat, state.lines.length, x, z);
  line.phase = 'fly';
  line.x = at.x;
  line.z = at.z;
  line.t = FLY_TICKS;
  line.fish = -1;
  line.catch = null;
}

/** The player pulls: strikes a bite, or brings the line in empty. */
export function pull(state: State, seat: number) {
  const line = state.lines[seat];
  if (!line) return;
  if (line.phase === 'bite') {
    const fish = state.fish.find((f) => f.id === line.fish);
    line.catch = fish ? fish.kind : 'sandal';
    if (fish) state.fish = state.fish.filter((f) => f !== fish);
  } else if (line.phase === 'fly' || line.phase === 'wait') {
    const fish = state.fish.find((f) => f.id === line.fish);
    if (fish) scare(fish, line);
    line.catch = null;
  } else return;
  line.phase = 'reel';
  line.t = REEL_TICKS;
  line.fish = -1;
}

function swimTo(fish: Fish, x: number, z: number, speed: number) {
  const dx = x - fish.x;
  const dz = z - fish.z;
  const d = Math.hypot(dx, dz);
  const step = speed * DT;
  if (d > 1e-6) {
    const want = Math.atan2(dz, dx);
    let turn = want - fish.dir;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    fish.dir += Math.max(-0.35, Math.min(0.35, turn));
  }
  if (d <= step) {
    fish.x = x;
    fish.z = z;
  } else {
    fish.x += (dx / d) * step;
    fish.z += (dz / d) * step;
  }
  return d;
}

/** One tick: fish swim, take floats and get away; lines fly, land and come in. */
export function step(state: State, tick: number, rng: Rng, open: boolean) {
  for (const line of state.lines) {
    if (line.phase === 'fly') {
      line.t--;
      if (line.t <= 0) {
        line.phase = 'wait';
        line.t = 0;
      }
    } else if (line.phase === 'wait') {
      line.t++;
      if (line.fish < 0 && line.t >= JUNK_AFTER && rng() < 1 / 60) {
        line.phase = 'bite';
        line.t = KINDS.sandal.window;
      }
    } else if (line.phase === 'bite') {
      line.t--;
      if (line.t <= 0) {
        const fish = state.fish.find((f) => f.id === line.fish);
        if (fish) scare(fish, line);
        line.phase = 'wait';
        line.t = 0;
        line.fish = -1;
        line.missAt = tick;
      }
    } else if (line.phase === 'reel') {
      line.t--;
      if (line.t <= 0) {
        if (line.catch) {
          line.points += KINDS[line.catch].points;
          line.bag[line.catch]++;
          line.caughtAt = tick;
        }
        line.phase = 'idle';
        line.t = 0;
      }
    } else line.t++;
  }

  for (const fish of state.fish) {
    const kind = KINDS[fish.kind];
    const line = fish.of >= 0 ? state.lines[fish.of] : undefined;
    if (fish.mode === 'approach' && line) {
      if (swimTo(fish, line.x, line.z, kind.speed * 0.6) <= NIBBLE_AT) {
        fish.mode = 'nibble';
        fish.t = 10 + Math.floor(rng() * 30);
      }
    } else if (fish.mode === 'nibble' && line) {
      if (line.phase === 'wait') {
        fish.t--;
        if (fish.t <= 0) {
          line.phase = 'bite';
          line.t = kind.window;
        }
      }
    } else {
      if (fish.mode === 'flee') {
        fish.t--;
        if (fish.t <= 0) fish.mode = 'swim';
      } else if (fish.mode !== 'swim') {
        fish.mode = 'swim';
        fish.of = -1;
      }
      const speed = fish.mode === 'flee' ? kind.speed * 1.6 : kind.speed * 0.45;
      if (swimTo(fish, fish.tx, fish.tz, speed) < 0.2) {
        const to = spotOnWater(rng, 0.8);
        fish.tx = to.x;
        fish.tz = to.z;
      }
    }
  }

  // Each float without a fish draws the nearest free one close enough.
  for (const line of state.lines) {
    if (line.phase !== 'wait' || line.fish >= 0) continue;
    let best: Fish | null = null;
    let bestD = ATTRACT;
    for (const fish of state.fish) {
      if (fish.mode !== 'swim') continue;
      const d = Math.hypot(fish.x - line.x, fish.z - line.z);
      if (d < bestD) {
        best = fish;
        bestD = d;
      }
    }
    if (best) {
      best.mode = 'approach';
      best.of = line.seat;
      line.fish = best.id;
    }
  }

  if (open) {
    state.spawn--;
    if (state.spawn <= 0 && state.fish.length < MAX_FISH) {
      addFish(state, rng);
      state.spawn = Math.floor(TICK_RATE * (1 + rng() * 1.5));
    }
  }
}

/** Places by points: most first, ties share. */
export function placesOf(state: State): number[] {
  return state.lines.map((l) => 1 + state.lines.filter((o) => o.points > l.points).length);
}
