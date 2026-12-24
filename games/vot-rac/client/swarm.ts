/** The creatures that came back, swimming about where the water is clear, never far from the boat. */
import { layoutOf } from '../server/game/bays.js';
import { BAYS, CREATURES } from '../server/game/content.js';
import type { State } from '../server/game/model.js';
import type { Atlas } from './atlas.js';
import type { Batch } from './gl.js';
import { LIFE } from './life.js';
import type { Murk } from './murk.js';

interface One {
  x: number;
  y: number;
  angle: number;
  /** Its place in the school, and its own beat. */
  ox: number;
  oy: number;
  beat: number;
}

interface School {
  creature: number;
  x: number;
  y: number;
  angle: number;
  goal: { x: number; y: number };
  /** Seconds to the next goal. */
  left: number;
  ones: One[];
  size: number;
}

const DARK = [0.03, 0.12, 0.2] as const;
const turnTo = (from: number, to: number, most: number) => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, gap));
};

/** Which creatures live in a bay; those of the open sea are from everywhere. */
export function livingIn(state: State, bay: number): number[] {
  const back = state.seas[bay]?.back ?? 0;
  if (bay < BAYS.length) return Array.from({ length: back }, (_, i) => bay * 4 + i);
  return Array.from({ length: back }, (_, i) => (15 + ((bay * 5 + i * 3) % 9)) % CREATURES.length);
}

export class Swarm {
  private schools: School[] = [];

  /** Every creature that lives here, already about. */
  enter(state: State, sight: number) {
    this.schools = [];
    for (const creature of livingIn(state, state.bay)) this.add(state, creature, sight, false);
  }

  /** One kind more; `arrive`: it comes swimming in from the edge of the picture. */
  add(state: State, creature: number, sight: number, arrive = true) {
    const life = LIFE[CREATURES[creature]?.id ?? ''];
    if (!life) return;
    const a = Math.random() * Math.PI * 2;
    const far = arrive ? sight * 0.95 : sight * (0.2 + Math.random() * 0.5);
    const x = state.boat.x + Math.cos(a) * far;
    const y = state.boat.y + Math.sin(a) * far;
    const spread = life.long * (0.9 + Math.sqrt(life.count) * 0.42);
    this.schools.push({
      ...{ creature, x, y, angle: a + Math.PI, left: arrive ? 4 : 0, size: 1 },
      goal: { x: state.boat.x, y: state.boat.y },
      ones: Array.from({ length: life.count }, (_, i) => {
        const turn = i * 2.4;
        const r = Math.sqrt(i / life.count) * spread;
        const [ox, oy] = [Math.cos(turn) * r, Math.sin(turn) * r * 0.8];
        return { x: x + ox, y: y + oy, angle: a + Math.PI, ox, oy, beat: Math.random() * 6 };
      }),
    });
  }

  move(state: State, murk: Murk, dt: number, time: number, sight: number) {
    const { r } = layoutOf(state.bay);
    const { boat } = state;
    for (const school of this.schools) {
      const life = LIFE[CREATURES[school.creature]?.id ?? ''];
      if (!life) continue;
      const lead = life.way === 'lead' && Math.hypot(boat.vx, boat.vy) > 2;
      school.left -= dt;
      const lost = Math.hypot(school.x - boat.x, school.y - boat.y) > sight * 1.5;
      if (school.left <= 0 || lost) {
        // The clearest of a few places in sight.
        let best = 9;
        for (let k = 0; k < 7; k++) {
          const a = Math.random() * Math.PI * 2;
          const far = sight * (0.12 + Math.random() * 0.45);
          const x = boat.x + Math.cos(a) * far;
          const y = boat.y + Math.sin(a) * far * 0.7;
          const foul = life.way === 'sky' ? 0 : murk.at(x, y);
          if (Math.hypot(x, y) < r * 0.94 && foul < best) {
            best = foul;
            school.goal = { x, y };
          }
        }
        school.left = 4 + Math.random() * 6;
      }
      let speed = life.speed;
      if (lead) {
        school.goal = {
          x: boat.x + boat.vx * 0.9 + Math.sin(time * 0.7 + school.creature) * sight * 0.14,
          y: boat.y + boat.vy * 0.9 + Math.cos(time * 0.6 + school.creature) * sight * 0.14,
        };
        speed = Math.max(speed, Math.hypot(boat.vx, boat.vy) * 1.25);
      }
      if (lost) speed = Math.max(speed, sight * 0.5);
      const dx = school.goal.x - school.x;
      const dy = school.goal.y - school.y;
      const near = Math.min(1, 0.35 + Math.hypot(dx, dy) / (life.long * 2 + 3));
      school.angle = turnTo(school.angle, Math.atan2(dy, dx), dt * (life.way === 'lead' ? 3 : 1.4));
      school.x += Math.cos(school.angle) * speed * near * dt;
      school.y += Math.sin(school.angle) * speed * near * dt;
      const [cs, sn] = [Math.cos(school.angle), Math.sin(school.angle)];
      for (const one of school.ones) {
        const sway = Math.sin(time * 0.8 + one.beat) * 0.35 * life.long;
        const gx = school.x + one.ox * cs - (one.oy + sway) * sn;
        const gy = school.y + one.ox * sn + (one.oy + sway) * cs;
        const ease = 1 - Math.exp(-dt * (life.way === 'crawl' ? 1 : 2.6));
        const [mx, my] = [(gx - one.x) * ease, (gy - one.y) * ease];
        one.x += mx;
        one.y += my;
        const walk = Math.hypot(mx, my) / Math.max(dt, 0.001);
        const heading = walk > 0.25 ? Math.atan2(my, mx) : school.angle;
        // A crab goes sideways.
        const goal = life.way === 'crawl' ? heading + Math.PI / 2 : heading;
        one.angle = turnTo(one.angle, goal, dt * 4);
        one.beat +=
          dt * life.beat * Math.PI * 2 * Math.min(1.8, 0.6 + walk / (life.speed * 1.5)) * 0.18;
      }
    }
  }

  /** Those under the water, or those over it. */
  draw(batch: Batch, atlas: Atlas, sky: boolean, time: number, shades: boolean) {
    for (const { creature, ones } of this.schools) {
      const id = CREATURES[creature]?.id ?? '';
      const life = LIFE[id];
      const sprite = atlas.life[id];
      if (!life || !sprite || (life.way === 'sky') !== sky) continue;
      for (const one of ones) {
        const beat = time * life.beat * Math.PI * 2 + one.beat;
        const swell = life.way === 'pulse' ? 1 + Math.sin(beat) * 0.1 : 1;
        const flap = sky ? 0.72 + 0.28 * Math.sin(beat) : 1;
        const pose = {
          ...{ angle: one.angle, sx: life.long * swell, sy: life.long * swell * flap },
          ...{ bend: life.bend, phase: beat },
        };
        if (shades) {
          const drop = sky ? life.long * 1.3 : life.long * 0.16 + 0.25;
          batch.put(sprite, one.x + drop * 0.7, one.y + drop, {
            ...{ ...pose, tone: DARK, flat: 1, alpha: sky ? 0.2 : 0.26 },
          });
        }
        batch.put(sprite, one.x, one.y, pose);
      }
    }
  }
}
