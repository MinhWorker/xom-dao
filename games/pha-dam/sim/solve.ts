/** Plays levels by trying shots out: finds a way to win each and how easily a person might. */
import { cos, random, type Seeded, sin } from '@xomdao/solo';
import { type Level } from '../server/game/levels.js';
import { PULL, type State } from '../server/game/model.js';
import { begin, launchOf, newRun, ratsLeft, stageLevel, step } from '../server/game/rules.js';

/** A pull (cm) and the tick after it at which the trick is set off; 0 for never. */
export type Shot = [x: number, y: number, trick: number];

export function start(level: Level): State {
  stageLevel(level);
  const state = newRun();
  begin(state, -1, level);
  return state;
}

/** Shoots and waits until the sling is ready or the level is over. */
export function shoot(state: State, [x, y, trick]: Shot): State {
  const next = structuredClone(state);
  step(next, [{ act: 'shoot', x, y }], () => {});
  for (let t = 1; t < 1500 && next.phase === 'fly'; t++)
    step(next, t === trick ? [{ act: 'trick' }] : [], () => {});
  // What is falling may still settle things.
  for (let t = 0; t < 400 && next.phase === 'aim' && next.bodies.some((b) => !b.asleep); t++)
    step(next, [], () => {});
  return next;
}

const pull = (degrees: number, far: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [Math.round(-cos(a) * far), Math.round(-sin(a) * far)];
};

/** Ticks at which a trick may be worth it: while the fruit is over the castle or on its way there. */
function tricks(fruit: string, [x, y]: [number, number], wind: number, many: number): number[] {
  if (fruit === 'cam') return [0];
  const { vx, x: x0 } = launchOf({ x, y });
  const at = (to: number) => {
    let [px, v, t] = [x0, vx, 0];
    while (px < to && t < 300 && v > 0) {
      px += v / 60;
      v += wind / 60;
      t++;
    }
    return t;
  };
  const [from, to] = fruit === 'chuoi' ? [9, 23] : fruit === 'sau' ? [13.5, 25] : [6, 24];
  const out = new Set<number>(fruit === 'mit' ? [0] : []);
  for (let i = 0; i < many; i++) out.add(at(from + ((to - from) * i) / (many - 1)));
  return [...out];
}

/** How well things stand: lower is better. */
function worth(level: Level, state: State): number {
  if (state.phase === 'won') return -1000 - (state.jar ? 50 : 0);
  const rats = ratsLeft(state);
  const hp = state.bodies.reduce(
    (sum, b) => sum + (b.kind.length === 1 ? Math.max(0, b.hp) : 0),
    0,
  );
  return rats * 100 + hp * 2 + state.bodies.length - (state.jar ? 25 : 0) - level.bodies.length;
}

/** The fewest shots that win, by trying many and going on from the best few. */
export function solve(level: Level, { beam = 3, angles = 30, jar = false } = {}): Shot[] | null {
  let front: { state: State; way: Shot[] }[] = [{ state: start(level), way: [] }];
  for (const fruit of level.fruits) {
    const found: { state: State; way: Shot[]; score: number }[] = [];
    for (const { state, way } of front) {
      const tried = (degrees: number, far: number) => {
        const p = pull(degrees, far);
        for (const t of tricks(fruit, p, level.wind, 4)) {
          const shot: Shot = [...p, t];
          const next = shoot(state, shot);
          if (next.phase === 'lost') continue;
          found.push({ state: next, way: [...way, shot], score: worth(level, next) });
        }
      };
      for (let i = 0; i < angles; i++) tried(-8 + (i * 84) / (angles - 1), PULL.most);
      for (let i = 0; i < angles / 3; i++) tried(5 + (i * 200) / angles, PULL.most * 0.85);
    }
    found.sort((a, b) => a.score - b.score);
    const won = found.filter((f) => f.state.phase === 'won' && (!jar || f.state.jar));
    if (won[0]) return won[0].way;
    // A win without the jar leads nowhere when the jar is wanted.
    front = found.filter((f) => f.state.phase === 'aim').slice(0, beam);
    if (!front.length) return null;
  }
  return null;
}

/** The share of tries a person wins who sees roughly what each of `looks` shots would do, and shoots a little off. */
export function ease(
  level: Level,
  seed: number,
  tries = 10,
  looks = 4,
): { won: number; used: number } {
  const luck: Seeded = { rng: seed };
  let won = 0;
  let used = 0;
  for (let i = 0; i < tries; i++) {
    let state = start(level);
    for (const fruit of level.fruits) {
      let best: { score: number; shot: Shot } | null = null;
      for (let k = 0; k < looks; k++) {
        const p = pull(-3 + random(luck) * 65, PULL.most * (random(luck) < 0.75 ? 1 : 0.85));
        const times = tricks(fruit, p, level.wind, 6);
        const shot: Shot = [...p, times[Math.floor(random(luck) * times.length)] ?? 0];
        const score = worth(level, shoot(state, shot));
        if (!best || score < best.score) best = { score, shot };
      }
      if (!best) break;
      const off = () => Math.round((random(luck) - 0.5) * 5);
      const [x, y, t] = best.shot;
      state = shoot(state, [x + off(), y + off(), t && Math.max(1, t + off())]);
      if (state.phase !== 'aim') break;
    }
    if (state.phase === 'won') {
      won++;
      used += state.shot;
    }
  }
  return { won: won / tries, used: won ? used / won : 0 };
}
