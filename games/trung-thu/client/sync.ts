/**
 * Turns the server's snapshots (10 a second) into a picture for every frame: the clock that says
 * which server tick is on screen, and the fish between two snapshots. Pure, no DOM.
 */
import { type Fish, SNAPSHOT_RATE, type State, TICK_RATE } from '../server/game/model.js';

export const TICK_MS = 1000 / TICK_RATE;
/** How far behind the server the pond is drawn: one snapshot gap plus room for jitter. */
export const INTERP_DELAY_MS = 1000 / SNAPSHOT_RATE + 50;
/** Arrival offsets kept to find the fastest the network has been lately. */
const CLOCK_SAMPLES = 40;

/** One snapshot: the server tick it is from and the whole Match state then. */
export interface Snapshot {
  tick: number;
  state: State;
}

/** The two snapshots the picture lies between, and how far along (0–1) it is. */
export interface Frame {
  /** The server tick on screen, fractional. */
  tick: number;
  from: Snapshot;
  to: Snapshot;
  alpha: number;
}

/**
 * Snapshots in the order they came, with an estimate of the server's clock. The estimate trusts
 * the snapshot that arrived fastest of the last few seconds, so a late packet does not push the
 * picture back.
 */
export class Timeline {
  private snaps: Snapshot[] = [];
  private offsets: number[] = [];

  get latest(): Snapshot | null {
    return this.snaps[this.snaps.length - 1] ?? null;
  }

  clear() {
    this.snaps = [];
    this.offsets = [];
  }

  /** Adds a snapshot that arrived at local time `now` (ms); one not newer than the last is ignored. */
  push(tick: number, state: State, now: number) {
    const last = this.latest;
    if (last && tick <= last.tick) return;
    this.snaps.push({ tick, state });
    this.offsets.push(now - tick * TICK_MS);
    if (this.offsets.length > CLOCK_SAMPLES) this.offsets.shift();
    if (this.snaps.length > 12) this.snaps.shift();
  }

  /** The server tick it is at local time `now`, fractional; `null` before the first snapshot. */
  serverTick(now: number): number | null {
    if (!this.offsets.length) return null;
    return (now - Math.min(...this.offsets)) / TICK_MS;
  }

  /** What to draw at local time `now`, `delayMs` behind the server; `null` before the first snapshot. */
  frame(now: number, delayMs = INTERP_DELAY_MS): Frame | null {
    const serverTick = this.serverTick(now);
    const first = this.snaps[0];
    if (serverTick === null || !first) return null;
    const tick = serverTick - delayMs / TICK_MS;
    let from = first;
    let to = first;
    for (const snap of this.snaps) {
      if (snap.tick <= tick) from = snap;
      else {
        to = snap;
        break;
      }
    }
    if (to.tick <= from.tick) return { tick, from, to: from, alpha: 0 };
    return {
      tick,
      from,
      to,
      alpha: Math.min(1, Math.max(0, (tick - from.tick) / (to.tick - from.tick))),
    };
  }
}

/** The fish of one frame, each between where two snapshots have it. */
export function fishAt(frame: Frame): Fish[] {
  const { from, to, alpha } = frame;
  const near = alpha < 0.5 ? from : to;
  const before = new Map(from.state.fish.map((f) => [f.id, f]));
  const after = new Map(to.state.fish.map((f) => [f.id, f]));
  const out: Fish[] = [];
  for (const f of near.state.fish) {
    const a = before.get(f.id) ?? f;
    const b = after.get(f.id) ?? f;
    let turn = b.dir - a.dir;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    out.push({
      ...f,
      x: a.x + (b.x - a.x) * alpha,
      z: a.z + (b.z - a.z) * alpha,
      dir: a.dir + turn * alpha,
    });
  }
  return out;
}
