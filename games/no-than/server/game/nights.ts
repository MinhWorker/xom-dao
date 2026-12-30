/** Who comes in a night, when and in which row: the same for everyone, and again when a night is played again. */
import { random, type Seeded } from '@xomdao/solo';
import { FOES, foeOf, kindOf } from './content.js';
import { H, TICK_RATE } from './model.js';
import { placeOf } from './power.js';
import { BOSS_SHARE, HORDE } from './tuning.js';

export interface Arrival {
  tick: number;
  kind: number;
  y: number;
}
export interface Night {
  arrivals: readonly Arrival[];
  /** Kinds and how many, the most first; the boss before all. */
  groups: readonly { kind: number; count: number }[];
  boss: number;
}

const known = new Map<number, Night>();

/** The kinds of one night with their shares: what is new leads, the rest take turns. */
function mixOf(night: number, rng: Seeded): [number, number][] {
  const open = FOES.flatMap((foe, kind) =>
    !foe.boss && foe.from <= night && foe.weight > 0 ? [kind] : [],
  );
  const fresh = open.find((kind) => foeOf(kind).from === night);
  if (fresh !== undefined && night > 1)
    return [
      [fresh, 0.6],
      [open[Math.floor(random(rng) * (open.length - 1))] ?? 0, 0.4],
    ];
  const bag = [...open];
  const draw = () => bag.splice(Math.floor(random(rng) * bag.length), 1)[0];
  const picked = [draw(), draw(), night > 12 ? draw() : undefined, night > 24 ? draw() : undefined];
  const shares = [0.45, 0.3, 0.25, 0.2];
  return picked.flatMap((kind, i): [number, number][] =>
    kind === undefined ? [] : [[kind, shares[i] ?? 0.2]],
  );
}

export function nightOf(night: number): Night {
  const old = known.get(night);
  if (old) return old;
  const rng: Seeded = { rng: Math.imul(night, 0x9e3779b1) | 0 };
  const isBoss = night % 10 === 0;
  const budget = Math.min(HORDE.most, HORDE.base + HORDE.more * night) * (isBoss ? BOSS_SHARE : 1);
  const long = Math.min(HORDE.longest, HORDE.seconds + HORDE.secondsMore * night) * TICK_RATE;
  const mix = mixOf(night, rng);
  const whole = mix.reduce((sum, [, share]) => sum + share, 0);
  const arrivals: Arrival[] = [];
  const counts = new Map<number, number>();
  for (const [kind, share] of mix) {
    const count = Math.max(1, Math.round((budget * share) / whole / foeOf(kind).weight));
    counts.set(kind, (counts.get(kind) ?? 0) + count);
    // In packs, each in rows close together.
    const packs = Math.max(1, Math.round(count / (4 + night * 0.12)));
    const size = Math.ceil(count / packs);
    let row = 0;
    let at = 0;
    for (let i = 0; i < count; i++) {
      if (i % size === 0) {
        row = 1.5 + random(rng) * (H - 3);
        at = ((Math.floor(i / size) + random(rng) * 0.7) / packs) * long;
      }
      arrivals.push({
        tick: Math.round(20 + at + (i % size) * (9 + random(rng) * 9)),
        kind,
        y: Math.max(0.6, Math.min(H - 0.6, row + (random(rng) - 0.5) * 3)),
      });
    }
  }
  const boss = isBoss ? kindOf(placeOf(night).boss) : -1;
  if (isBoss) arrivals.push({ tick: Math.round(long * 0.3), kind: boss, y: H / 2 });
  arrivals.sort((a, b) => a.tick - b.tick || a.kind - b.kind);
  const groups = [...counts]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);
  if (isBoss) groups.unshift({ kind: boss, count: 1 });
  const made = { arrivals, groups, boss };
  if (known.size > 200) known.clear();
  known.set(night, made);
  return made;
}
