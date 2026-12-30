/**
 * Every ant on the screen. The rules know squads; here each ant of a squad has a place of its own
 * that it walks to: on the trail, around what it hauls or fights. It never jumps.
 */
import { KINDS, type Kind, NEST, ZONES } from '../server/game/content.js';
import { BACK, DOWN, FIGHT, HAUL, type Squad, type State } from '../server/game/model.js';
import { headcount, soldiersOf, speed, workersOf } from '../server/game/nest.js';
import { type Walk, walkOf } from '../server/game/path.js';
import { COLONY } from '../server/game/tuning.js';
import { ATLAS, LOOKS, STEPS } from './art.js';
import type { Painter, Sprite } from './gl.js';

/** The most ants drawn of one squad. */
const FEW = 22;
const DARK = [0.13, 0.07, 0.05] as const;

/** One caste's ants, `FEW` places for each squad. */
class Troop {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly a: Float32Array;
  readonly out: Uint8Array;
  /** Each squad's way along its trail now and a tick ago. */
  readonly now: Float64Array;
  readonly before: Float64Array;
  readonly trail: Int32Array;
  /** Which side of its front a squad trails on: 1 outward bound, -1 homeward, sliding between. */
  readonly lean: Float32Array;

  constructor(readonly squads: number) {
    const n = squads * FEW;
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.a = new Float32Array(n);
    this.out = new Uint8Array(n);
    this.now = new Float64Array(squads);
    this.before = new Float64Array(squads);
    this.trail = new Int32Array(squads);
    this.lean = new Float32Array(squads);
  }
}

/** A steady number in 0..1 for the ant at place `i`. */
const odd = (i: number) => {
  const x = Math.imul(i + 1, 0x9e3779b1) >>> 0;
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
};

/**
 * The place of number `k` of `n` ants on something `rx` by `ry`: heads to its rim first, then a second
 * row behind them, a few on top so that it can still be seen, and the rest in rows further out.
 */
function ringSpot(k: number, n: number, rx: number, ry: number, ant: number, turn: number) {
  const seats = Math.max(6, Math.floor((Math.PI * (rx + ry + ant)) / (ant * 0.52)));
  const climb = Math.min(5, Math.floor(seats * 0.25));
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const top = k >= seats * 2 && k < seats * 2 + climb;
  let a: number;
  let ex: number;
  let ey: number;
  if (top) {
    a = odd(k) * Math.PI * 2;
    const far = 0.25 + odd(k * 7 + 3) * 0.6;
    ex = Math.cos(a) * rx * far;
    ey = Math.sin(a) * ry * far;
    a = odd(k * 3) * 6;
  } else {
    const i = k < seats * 2 ? k : k - climb;
    const all = n <= seats * 2 ? n : n - climb;
    const ring = Math.floor(i / seats);
    const on = Math.min(seats, all - ring * seats);
    a = ((i % seats) / Math.max(1, on)) * Math.PI * 2 + ring * 0.7;
    const out = ant * (0.24 + ring * 0.74);
    ex = Math.cos(a) * (rx + out);
    ey = Math.sin(a) * (ry + out);
    a = Math.atan2(-ey, -ex);
  }
  return { x: ex * cos - ey * sin, y: ex * sin + ey * cos, a: a + turn, top };
}

/** A haul as it is drawn: gliding between ticks, rocking on its bearers. */
export interface Load {
  x: number;
  y: number;
  turn: number;
  /** Raised off the floor, 0 to 1. */
  up: number;
  crew: number;
}

export class Swarm {
  private readonly troops = {
    tho: new Troop(COLONY.workers),
    linh: new Troop(COLONY.soldiers),
  };
  private tick = -1;
  private time = 0;
  readonly loads = new Map<number, Load>();

  constructor(private readonly painter: Painter) {}

  reset() {
    for (const troop of Object.values(this.troops)) {
      troop.out.fill(0);
      troop.trail.fill(0);
    }
    this.loads.clear();
    this.tick = -1;
  }

  /** Remembers where the squads were, when a tick has gone by. */
  private remember(state: State, tick: number) {
    if (tick === this.tick) return;
    this.tick = tick;
    for (const [troop, squads] of [
      [this.troops.tho, state.workers],
      [this.troops.linh, state.soldiers],
    ] as const)
      for (const [i, { s }] of squads.entries()) {
        troop.before[i] = troop.now[i] as number;
        troop.now[i] = s;
      }
  }

  private hauls(state: State, dt: number) {
    const live = new Set<number>();
    for (const m of state.morsels) {
      if (m.weight <= 0) continue;
      live.add(m.id);
      let load = this.loads.get(m.id);
      if (!load) {
        const turn = m.trophy >= 0 ? 0 : (odd(m.id) - 0.5) * 1.8;
        load = { x: m.x, y: m.y, turn, up: 0, crew: 0 };
        this.loads.set(m.id, load);
      }
      const ease = Math.min(1, dt * 9);
      const dx = m.x - load.x;
      const dy = m.y - load.y;
      if (Math.abs(dx) + Math.abs(dy) > 120) {
        load.x = m.x;
        load.y = m.y;
      } else {
        load.x += dx * ease;
        load.y += dy * ease;
      }
      const up = m.t ? 1 : 0;
      load.up += (up - load.up) * Math.min(1, dt * 4);
      load.crew = 0;
    }
    for (const id of this.loads.keys()) if (!live.has(id)) this.loads.delete(id);
  }

  /** Moves everyone on and draws those on the floor; returns a call that draws those on hauls. */
  draw(state: State, tick: number, alpha: number, dt: number, low: boolean) {
    this.remember(state, tick);
    this.time += dt;
    this.hauls(state, dt);
    const long = ZONES[state.zone]?.ant ?? 20;
    const pace = speed(state);
    const over: (() => void)[] = [];
    const trails = new Map(state.trails.map((t) => [t.id, walkOf(t.pts)] as const));
    const hauls = new Map(state.morsels.map((m) => [m.id, m] as const));
    // How many are on each haul or foe, to share the room around it.
    const crowd = new Map<number, number>();
    const places = new Map<number, number>();
    const castes = [
      ['linh', state.soldiers, soldiersOf(state), long * 1.5],
      ['tho', state.workers, workersOf(state), long],
    ] as const;
    const goalOf = (squad: Squad, walk: Walk | undefined) => {
      if (squad.m === HAUL) return squad.f;
      if (squad.m !== FIGHT || !walk) return 0;
      const { x, y } = walk.at(squad.s);
      const foe = state.foes.reduce<(typeof state.foes)[number] | null>(
        (best, f) =>
          !best || Math.hypot(f.x - x, f.y - y) < Math.hypot(best.x - x, best.y - y) ? f : best,
        null,
      );
      return foe ? -foe.id : 0;
    };
    const shown = (ants: number, squads: number, i: number) =>
      Math.min(low ? 8 : FEW, headcount(ants, squads, i));
    for (const [, squads, ants] of castes)
      for (const [i, squad] of squads.entries()) {
        const goal = squad.t ? goalOf(squad, trails.get(squad.t)) : 0;
        if (goal) crowd.set(goal, (crowd.get(goal) ?? 0) + shown(ants, squads.length, i));
      }

    for (const [caste, squads, ants, size] of castes) {
      const troop = this.troops[caste];
      const sprites = ATLAS.ants[caste];
      for (const [i, squad] of squads.entries()) {
        const walk = trails.get(squad.t);
        const n = shown(ants, squads.length, i);
        if (!squad.t || !walk) {
          for (let j = 0; j < FEW; j++) troop.out[i * FEW + j] = 0;
          troop.trail[i] = 0;
          continue;
        }
        if (troop.trail[i] !== squad.t) {
          troop.trail[i] = squad.t;
          troop.before[i] = squad.s;
          troop.lean[i] = 1;
        }
        const was = troop.before[i] as number;
        const s = Math.abs(squad.s - was) > pace ? squad.s : was + (squad.s - was) * alpha;
        const home = squad.m === BACK ? -1 : 1;
        const lean = troop.lean[i] as number;
        troop.lean[i] = lean + Math.max(-dt * 2.4, Math.min(dt * 2.4, home - lean));
        const goal = goalOf(squad, walk);
        const haul = goal > 0 ? hauls.get(goal) : undefined;
        const load = haul && this.loads.get(goal);
        const foe = goal < 0 ? state.foes.find(({ id }) => id === -goal) : undefined;
        for (let j = 0; j < n; j++) {
          const k = i * FEW + j;
          const luck = odd(k + (caste === 'linh' ? 9999 : 0));
          let tx: number;
          let ty: number;
          let ta = Number.NaN;
          let top = false;
          if ((haul && load) || foe) {
            const place = places.get(goal) ?? 0;
            places.set(goal, place + 1);
            const look = haul ? LOOKS[haul.kind as Kind] : { rx: 34, ry: 34 };
            const at = haul && load ? load : (foe as { x: number; y: number });
            const spot = ringSpot(
              place,
              crowd.get(goal) ?? 1,
              look.rx,
              look.ry,
              size,
              load?.turn ?? this.time * 0.2,
            );
            const tug = haul?.t ? 0.6 : 2.6;
            tx = at.x + spot.x + Math.sin(this.time * 17 + luck * 40) * tug * 0.5;
            ty = at.y + spot.y + Math.cos(this.time * 15 + luck * 70) * tug * 0.5;
            ta = spot.a;
            top = haul !== undefined && (spot.top || Boolean(haul.t));
          } else {
            const row = Math.floor(j / 3) + luck * 0.5;
            const along = Math.max(0, Math.min(walk.length, s - row * size * 1.05 * lean));
            const at = walk.at(along);
            const ahead = walk.at(Math.min(walk.length, along + 9));
            const behind = walk.at(Math.max(0, along - 9));
            let dx = ahead.x - behind.x;
            let dy = ahead.y - behind.y;
            const norm = Math.hypot(dx, dy) || 1;
            dx /= norm;
            dy /= norm;
            // Outward bound on one side of the trail and homeward on the other, never in step.
            const lane =
              ((j % 3) - 1) * (n > 2 ? 0.55 : 0) +
              lean * 0.42 +
              (luck - 0.5) * 0.7 +
              Math.sin(along * 0.045 + luck * 30) * 0.34;
            tx = at.x - dy * lane * size;
            ty = at.y + dx * lane * size;
          }
          if (!troop.out[k]) {
            troop.out[k] = 1;
            const fresh = squad.s < pace * 0.4;
            troop.x[k] = fresh ? NEST.x + (luck - 0.5) * 16 : tx;
            troop.y[k] = fresh ? NEST.y + (luck - 0.5) * 16 : ty;
            troop.a[k] = Number.isNaN(ta) ? 0 : ta;
          }
          const x = troop.x[k] as number;
          const y = troop.y[k] as number;
          const dx = tx - x;
          const dy = ty - y;
          const away = Math.hypot(dx, dy);
          const down = squad.m === DOWN;
          const step = down ? 0 : Math.min(away, pace * dt * 2.3 + away * Math.min(1, dt * 3));
          const nx = away ? x + (dx / away) * step : x;
          const ny = away ? y + (dy / away) * step : y;
          troop.x[k] = nx;
          troop.y[k] = ny;
          let a = troop.a[k] as number;
          const settled = !Number.isNaN(ta) && away < size * 0.5;
          if (!down && (settled || step > 0.05)) {
            const want = settled ? ta : Math.atan2(dy, dx);
            let turn = want - a;
            turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
            a += turn * Math.min(1, dt * 12);
            troop.a[k] = a;
          }
          const moving = step > pace * dt * 0.3 || haul?.t;
          const gait = down
            ? STEPS
            : moving
              ? Math.floor((this.time * (pace / long) * 5 + luck * STEPS) % STEPS)
              : foe || haul
                ? Math.floor((this.time * 9 + luck * STEPS) % STEPS)
                : 0;
          const sprite = sprites[gait] as Sprite;
          const bit = squad.c >= 0 && !down ? KINDS[squad.c] : undefined;
          const { painter } = this;
          const paint = () => {
            if (!low)
              painter.shape(
                sprite,
                nx + size * 0.07,
                ny + size * 0.09,
                DARK,
                0.5,
                a,
                size,
                size,
                1,
              );
            painter.sprite(sprite, nx, ny, a, size);
            if (!bit) return;
            const reach = size * 0.62;
            const grain = Math.min(1, (long / 26) * 0.95);
            painter.sprite(
              ATLAS.foods[bit],
              nx + Math.cos(a) * reach,
              ny + Math.sin(a) * reach,
              a + 1.2 + luck * 0.6,
              grain,
            );
          };
          if (top) over.push(paint);
          else paint();
        }
        for (let j = n; j < FEW; j++) troop.out[i * FEW + j] = 0;
      }
    }
    return () => {
      for (const paint of over) paint();
    };
  }
}
