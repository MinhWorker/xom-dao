/**
 * The computer's angler: casts at the best fish in reach, waits, and strikes a bite after a
 * reaction time that depends on the level. Pure: everything it needs is in the State.
 */
import type { RealtimeBotContext } from '@xomdao/sdk';
import {
  type BotLevel,
  type Input,
  jettyOf,
  KINDS,
  type Options,
  REACH,
  type State,
} from './model.js';

const LEVELS: Record<BotLevel, { rest: number; react: number; aim: number; patience: number }> = {
  easy: { rest: 34, react: 19, aim: 1.6, patience: 260 },
  normal: { rest: 18, react: 12, aim: 0.8, patience: 200 },
  hard: { rest: 8, react: 6, aim: 0.25, patience: 160 },
};

/** A small number in [-1, 1] that stays the same for the same (a, b). */
const wobble = (a: number, b: number) => ((a * 7919 + b * 104729) % 2000) / 1000 - 1;

export function botInput(ctx: RealtimeBotContext<State, Options>): Input | null {
  const { state, player, tick } = ctx;
  const line = state.lines[player.seat];
  if (!line) return null;
  const level = LEVELS[ctx.options.level];
  if (line.phase === 'bite') {
    const kind = line.fish >= 0 ? state.fish.find((f) => f.id === line.fish)?.kind : 'sandal';
    const window = KINDS[kind ?? 'sandal'].window;
    const waited = window - line.t;
    return waited >= level.react + (line.fish & 3) ? { act: 'pull' } : null;
  }
  if (line.phase === 'wait')
    return line.fish < 0 && line.t > level.patience ? { act: 'pull' } : null;
  if (line.phase !== 'idle' || line.t < level.rest + (tick % 7)) return null;

  const jetty = jettyOf(player.seat, state.lines.length);
  const taken = new Set(state.lines.map((l) => l.fish));
  let best: { x: number; z: number; score: number } | null = null;
  for (const fish of state.fish) {
    if (fish.mode !== 'swim' || taken.has(fish.id)) continue;
    const d = Math.hypot(fish.x - jetty.x, fish.z - jetty.z);
    if (d > REACH) continue;
    const near = state.lines.some(
      (l) =>
        l.seat !== player.seat && l.phase === 'wait' && Math.hypot(l.x - fish.x, l.z - fish.z) < 2,
    );
    const score = KINDS[fish.kind].points * 3 - d * 0.3 - (near ? 6 : 0);
    if (!best || score > best.score) {
      const lead = 0.8;
      best = {
        x: fish.x + Math.cos(fish.dir) * lead + wobble(fish.id, tick) * level.aim,
        z: fish.z + Math.sin(fish.dir) * lead + wobble(tick, fish.id) * level.aim,
        score,
      };
    }
  }
  if (best) return { act: 'cast', x: best.x, z: best.z };
  return { act: 'cast', x: jetty.x + wobble(tick, player.seat) * 3, z: jetty.z - 4 };
}
