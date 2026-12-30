import { SoloGame } from '@xomdao/solo';
import { z } from 'zod';

export const HZ = 20;
/** `ticks` is how long one worker takes to mine one of the unit's material. */
export const units = [
  { name: 'Cung Tre', material: 'Tre', cost: 20, ticks: 12, prey: 'Dơi', hp: 32, speed: 6 },
  { name: 'Nỏ Sắt', material: 'Sắt', cost: 15, ticks: 20, prey: 'Giáp', hp: 53, speed: 3 },
  { name: 'Pháo Lửa', material: 'Diêm tiêu', cost: 10, ticks: 30, prey: 'Bầy', hp: 23, speed: 5 },
] as const;
export type Kind = 0 | 1 | 2;
export const kinds: Kind[] = [0, 1, 2];
/** The crew a run starts with, and the largest it can grow to. */
export const CREW = 3;
export const MAX_CREW = 6;
/** Where a worker without a mine stands. */
export const CAMP = -1;
function mine(kind: Kind, stock: number) {
  return { kind, stock, progress: 0 };
}
function pass(name: string, seconds: number, mines: ReturnType<typeof mine>[], wave: string) {
  return { name, seconds, mines, wave: Array.from(wave, (c) => kinds[Number(c)] ?? 0) };
}
export const levels = [
  pass('Đồi Trúc', 20, [mine(0, 120), mine(1, 45)], '0000100010'),
  pass('Khe Sắt', 24, [mine(1, 90), mine(0, 100)], '11011011011101'),
  pass('Dốc Lửa', 24, [mine(0, 140), mine(2, 60)], '22220222022022202202'),
  pass('Thác Bạc', 26, [mine(1, 90), mine(2, 60), mine(0, 60)], '112221112221122211'),
  pass('Đèo Mây', 28, [mine(0, 120), mine(1, 75), mine(2, 50)], '000011122220001112220011'),
  pass('Cổng Trời', 30, [mine(2, 60), mine(0, 120), mine(1, 105)], '1110022211000222111000222111'),
];
const index = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const schema = z.union([
  z.enum(['next', 'retry', 'fire', 'grow']),
  z.object({ act: z.enum(['dig', 'hire', 'focus']), index }),
]);
export type Input = z.infer<typeof schema>;
type Phase = 'plan' | 'mine' | 'fight' | 'lost' | 'won' | 'done';
type Enemy = { kind: Kind; hp: number; distance: number; id: number };
type Trio = [number, number, number];
function empty(): Trio {
  return [0, 0, 0];
}
function camped(count: number) {
  return Array.from({ length: count }, (_, id) => ({ id, at: CAMP }));
}
export function stage(level = 0, points = 0, count = CREW) {
  const config = levels[level]!;
  return {
    level,
    points,
    phase: 'plan' as Phase,
    left: HZ * config.seconds,
    wall: 100,
    /** The workers, the last one sent to a mine at the end. */
    crew: camped(count),
    mines: config.mines.map((m) => ({ ...m })),
    bag: empty(),
    army: empty(),
    focus: null as Kind | null,
    foes: [] as Enemy[],
    sent: 0,
    charges: 2,
    flash: 0,
    targets: empty(),
  };
}
export type State = ReturnType<typeof stage>;
export function health(s: State, k: Kind) {
  return units[k].hp + Math.max(0, s.level - 2) * 4;
}
export function crewAt(s: State, place: number) {
  return s.crew.filter((w) => w.at === place).length;
}
/** What the next worker costs, in bamboo. */
export function crewPrice(s: State) {
  return 20 + (s.crew.length - CREW) * 15;
}
export type Cue = 'grow' | 'hire' | 'fire' | 'win' | 'lost' | 'fight' | 'move';
export function duration(s: State) {
  return (levels[s.level]!.wave.length + 8) * HZ;
}

/** Sends one more worker to mine `i`: a free one, else the last one sent to another mine. */
function dig(s: State, i: number) {
  const free = crewAt(s, CAMP) > 0;
  const n = s.crew.findLastIndex((w) => (free ? w.at === CAMP : w.at !== i));
  const [worker] = n < 0 ? [] : s.crew.splice(n, 1);
  if (!worker) return false;
  s.crew.push({ ...worker, at: i });
  return true;
}

function act(s: State, input: Input, emit: (cue: Cue) => void) {
  if (input === 'next' && s.phase === 'won') {
    if (s.level === levels.length - 1) s.phase = 'done';
    else Object.assign(s, stage(s.level + 1, s.points, s.crew.length));
  } else if (input === 'retry' && s.phase === 'lost')
    Object.assign(s, stage(s.level, s.points, s.crew.length));
  else if (s.phase === 'fight') {
    if (input === 'fire' && s.charges && s.foes.length && !s.flash) {
      s.charges--;
      s.flash = 9;
      for (const f of s.foes) f.hp -= 14;
      emit('fire');
    } else if (typeof input === 'object' && input.act === 'focus')
      s.focus = input.index === s.focus ? null : input.index;
  } else if (s.phase === 'plan' || s.phase === 'mine') {
    if (input === 'grow') {
      if (s.crew.length >= MAX_CREW || s.bag[0] < crewPrice(s)) return;
      s.bag[0] -= crewPrice(s);
      s.crew.unshift({ id: s.crew.length, at: CAMP });
      emit('grow');
    } else if (typeof input === 'object') {
      const i = input.index;
      if (input.act === 'hire' && s.bag[i] >= units[i].cost) {
        s.bag[i] -= units[i].cost;
        s.army[i]++;
        emit('hire');
      } else if (input.act === 'dig' && s.mines[i]?.stock && dig(s, i)) {
        s.phase = 'mine';
        emit('move');
      }
    }
  }
}

function harvest(s: State) {
  s.mines.forEach((m, i) => {
    m.progress += crewAt(s, i);
    if (m.progress < units[m.kind].ticks) return;
    m.progress -= units[m.kind].ticks;
    s.bag[m.kind]++;
    m.stock--;
    if (m.stock) return;
    m.progress = 0;
    for (const w of s.crew) if (w.at === i) w.at = CAMP;
  });
}

/** Each company fires a volley, retargeting after a kill. */
function volley(s: State) {
  s.targets = empty();
  for (const k of kinds) {
    for (let n = 0; n < s.army[k]; n++) {
      const target =
        s.foes.find((f) => f.hp > 0 && f.kind === s.focus) ??
        s.foes.find((f) => f.hp > 0 && f.kind === k) ??
        s.foes.find((f) => f.hp > 0);
      if (!target) break;
      s.targets[k] = target.distance + 1;
      target.hp -= target.kind === k ? [8, 11, 6][k]! : k === 0 ? 2 : 3;
      if (k === 2)
        for (const other of s.foes)
          if (
            other !== target &&
            other.kind === 2 &&
            Math.abs(other.distance - target.distance) <= 110
          )
            other.hp -= 4;
    }
  }
  s.foes = s.foes.filter((f) => f.hp > 0);
  s.wall = Math.max(
    0,
    s.wall - s.foes.reduce((sum, f) => sum + (f.distance ? 0 : f.kind === 1 ? 13 : 8), 0),
  );
}

function fight(s: State, emit: (cue: Cue) => void) {
  const wave = levels[s.level]!.wave;
  const t = duration(s) - s.left;
  if (s.flash) {
    s.flash--;
    s.foes = s.foes.filter((f) => f.hp > 0);
  }
  if (t % HZ === 0 && s.sent < wave.length) {
    const kind = wave[s.sent]!;
    s.foes.push({ id: s.sent++, kind, hp: health(s, kind), distance: 400 });
  }
  for (const f of s.foes) f.distance = Math.max(0, f.distance - units[f.kind].speed);
  s.foes.sort((a, b) => a.distance - b.distance);
  if (t % HZ === HZ - 1) volley(s);
  s.left--;
  if (s.wall && s.sent === wave.length && !s.foes.length) {
    s.phase = 'won';
    s.points += 100 + s.wall + Math.floor(s.left / HZ);
    emit('win');
  } else if (!s.wall || !s.left) {
    s.phase = 'lost';
    emit('lost');
  }
}

export class PassGame extends SoloGame<State, Input, unknown, Cue> {
  override readonly tickRate = HZ;
  override readonly saveVersion = 2;
  readonly inputSchema = schema;
  /** Version 1 gave each pass a crew of its own: its pass starts over, or the next if it was won. */
  override upgrade(old: unknown, version: number): State | null {
    if (version !== 1) return null;
    const { level, points, phase } = old as Pick<State, 'level' | 'points' | 'phase'>;
    const next = Math.min(level + (phase === 'won' ? 1 : 0), levels.length - 1);
    const s = stage(next, points, [3, 4, 4, 5, 5, 6][next]);
    if (phase === 'done' || (phase === 'won' && next === level)) s.phase = 'done';
    return s;
  }
  start() {
    return stage();
  }
  step(s: State, inputs: readonly Input[], emit: (cue: Cue) => void) {
    for (const input of inputs) act(s, input, emit);
    if (s.phase === 'mine') {
      harvest(s);
      if (!--s.left) {
        s.phase = 'fight';
        s.left = duration(s);
        emit('fight');
      }
    } else if (s.phase === 'fight') fight(s, emit);
  }
  over(s: State) {
    return s.phase === 'done';
  }
  score(s: State) {
    return s.points;
  }
}
