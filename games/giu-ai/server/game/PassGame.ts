import { SoloGame } from '@xomdao/solo';
import { z } from 'zod';

export const HZ = 20;
export const units = [
  { name: 'Cung thủ', material: 'Tre', cost: 6, prey: 'Dơi', hp: 32, speed: 6 },
  { name: 'Nỏ thủ', material: 'Sắt', cost: 5, prey: 'Giáp', hp: 53, speed: 3 },
  { name: 'Pháo thủ', material: 'Diêm tiêu', cost: 4, prey: 'Bầy', hp: 23, speed: 5 },
] as const;
export type Kind = 0 | 1 | 2;
export const kinds: Kind[] = [0, 1, 2];
function mine(kind: Kind, stock: number, seconds: number, min = 1) {
  return { kind, stock, seconds, min, workers: 0, progress: 0 };
}
function pass(
  name: string,
  workers: number,
  seconds: number,
  mines: ReturnType<typeof mine>[],
  wave: string,
) {
  return { name, workers, seconds, mines, wave: Array.from(wave, (c) => kinds[Number(c)] ?? 0) };
}
export const levels = [
  pass('Đồi Trúc', 3, 20, [mine(0, 30, 2), mine(1, 15, 3)], '0000100010'),
  pass('Khe Sắt', 4, 24, [mine(1, 30, 3, 2), mine(0, 18, 2)], '11011011011101'),
  pass(
    'Dốc Lửa',
    4,
    24,
    [mine(0, 24, 2), mine(2, 24, 3, 2), mine(0, 12, 1)],
    '22220222022022202202',
  ),
  pass('Thác Bạc', 5, 26, [mine(1, 30, 3, 2), mine(2, 24, 4, 2)], '112221112221122211'),
  pass(
    'Đèo Mây',
    5,
    28,
    [mine(0, 24, 2), mine(1, 25, 3, 2), mine(2, 20, 4, 2)],
    '000011122220001112220011',
  ),
  pass(
    'Cổng Trời',
    6,
    30,
    [mine(2, 24, 4, 3), mine(0, 24, 2, 2), mine(1, 35, 3, 2)],
    '1110022211000222111000222111',
  ),
];
const index = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const schema = z.union([
  z.enum(['start', 'next', 'retry', 'fire']),
  z.object({ act: z.enum(['add', 'remove', 'hire', 'focus']), index }),
]);
export type Input = z.infer<typeof schema>;
type Phase = 'plan' | 'mine' | 'fight' | 'lost' | 'won' | 'done';
type Enemy = { kind: Kind; hp: number; distance: number; id: number };
type Trio = [number, number, number];
function empty(): Trio {
  return [0, 0, 0];
}
export function stage(level = 0, points = 0) {
  const config = levels[level]!;
  return {
    level,
    points,
    phase: 'plan' as Phase,
    left: HZ * config.seconds,
    wall: 100,
    free: config.workers,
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
export type Cue = 'hire' | 'fire' | 'win' | 'lost' | 'fight' | 'move';
export function duration(s: State) {
  return (levels[s.level]!.wave.length + 8) * HZ;
}

function act(s: State, input: Input, emit: (cue: Cue) => void) {
  if (input === 'next' && s.phase === 'won') {
    if (s.level === levels.length - 1) s.phase = 'done';
    else Object.assign(s, stage(s.level + 1, s.points));
  } else if (input === 'retry' && s.phase === 'lost') Object.assign(s, stage(s.level, s.points));
  else if (input === 'start' && s.phase === 'plan' && s.mines.some((m) => m.workers >= m.min))
    s.phase = 'mine';
  else if (s.phase === 'fight') {
    if (input === 'fire' && s.charges && s.foes.length && !s.flash) {
      s.charges--;
      s.flash = 9;
      for (const f of s.foes) f.hp -= 14;
      emit('fire');
    } else if (typeof input === 'object' && input.act === 'focus')
      s.focus = input.index === s.focus ? null : input.index;
  } else if (typeof input === 'object' && (s.phase === 'plan' || s.phase === 'mine')) {
    const i = input.index;
    if (input.act === 'hire' && s.bag[i] >= units[i].cost) {
      s.bag[i] -= units[i].cost;
      s.army[i]++;
      emit('hire');
    }
    const m = s.mines[i];
    if (!m?.stock) return;
    if (input.act === 'add' && s.free) {
      s.free--;
      m.workers++;
      emit('move');
    }
    if (input.act === 'remove' && m.workers) {
      s.free++;
      m.workers--;
      emit('move');
    }
  }
}

function harvest(s: State) {
  for (const m of s.mines) {
    if (m.workers < m.min) continue;
    m.progress += m.workers;
    if (m.progress < m.seconds * HZ) continue;
    m.progress -= m.seconds * HZ;
    s.bag[m.kind]++;
    m.stock--;
    if (!m.stock) {
      s.free += m.workers;
      m.workers = 0;
      m.progress = 0;
    }
  }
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
  readonly inputSchema = schema;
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
