/**
 * What each line shows, frame by frame: the server's snapshots turned into phases that run on
 * the picture's own clock, so a cast or a leaping fish moves smoothly between snapshots, and the
 * player's own casts and strikes show at the tap instead of when the server answers. Pure, no DOM.
 */
import {
  FLY_TICKS,
  KINDS,
  type Kind,
  type Line,
  type LinePhase,
  REEL_TICKS,
  type State,
} from '../server/game/model.js';
import { FLY_MS, REEL_MS } from './motion.js';
import { type Frame, TICK_MS } from './sync.js';

/** How long a cast or strike is shown ahead of a server that never answers. */
const GIVE_UP_MS = 1500;

export interface ShownLine {
  seat: number;
  phase: LinePhase;
  /** How long the phase has been on screen (ms). */
  age: number;
  /** Where the float is, or flies to, or was pulled from. */
  x: number;
  z: number;
  /** What is coming in on the hook. */
  what: Kind | null;
  /** The fish at the float, or the one being brought in; -1 for none. */
  fish: number;
}

/** Something that has just happened on screen. */
export interface LineEvent {
  kind: 'cast' | 'land' | 'bite' | 'miss' | 'strike' | 'pull' | 'caught';
  seat: number;
  x: number;
  z: number;
  what: Kind | null;
}

/** The kind of what has bitten `line`: a fish, or an old sandal. */
export const hookedKind = (line: Line, state: State): Kind =>
  state.fish.find((f) => f.id === line.fish)?.kind ?? 'sandal';

/** The tick the phase of `line`, as the snapshot of `tick` has it, began. */
export function phaseStart(line: Line, tick: number, state: State): number {
  if (line.phase === 'fly') return tick - (FLY_TICKS - line.t);
  if (line.phase === 'reel') return tick - (REEL_TICKS - line.t);
  if (line.phase === 'bite') return tick - (KINDS[hookedKind(line, state)].window - line.t);
  return tick - line.t;
}

/** Seat `seat`'s line at the frame's own tick, and when its phase began. */
export function lineAt(frame: Frame, seat: number): { line: Line; start: number } | null {
  const { from, to, tick } = frame;
  for (const snap of [to, from]) {
    const line = snap.state.lines[seat];
    if (!line) continue;
    const start = phaseStart(line, snap.tick, snap.state);
    if (start <= tick || snap === from) return { line, start };
  }
  return null;
}

/** One line on screen. `update` it every frame, then read `shown` and `take` what happened. */
export class LineShow {
  readonly shown: ShownLine;
  private happened: LineEvent[] = [];
  private since = 0;
  /** A cast or strike shown before the server has it. */
  private guess: { seq: number; at: number } | null = null;
  private fresh = true;
  /** The Match is over: the line comes in and nothing more is taken from the server. */
  private packed = false;

  constructor(readonly seat: number) {
    this.shown = { seat, phase: 'idle', age: 0, x: 0, z: 0, what: null, fish: -1 };
  }

  /** What happened since it was last asked. */
  take() {
    const { happened } = this;
    this.happened = [];
    return happened;
  }

  private tell(kind: LineEvent['kind']) {
    const { seat, x, z, what } = this.shown;
    this.happened.push({ kind, seat, x, z, what });
  }

  private turn(phase: LinePhase, since: number) {
    this.shown.phase = phase;
    this.since = since;
  }

  /** The player casts to (x, z) now; input `seq` carries it. */
  cast(x: number, z: number, seq: number, now: number) {
    Object.assign(this.shown, { x, z, what: null, fish: -1 });
    this.turn('fly', now);
    this.guess = { seq, at: now };
    this.tell('cast');
  }

  /** The player pulls now: strikes `what` has bitten, or brings the line in with null. */
  pull(what: Kind | null, seq: number, now: number) {
    this.shown.what = what;
    if (!what) this.shown.fish = -1;
    this.turn('reel', now);
    this.guess = { seq, at: now };
    this.tell(what ? 'strike' : 'pull');
  }

  /** The Match is over: brings in a line that is still out. */
  packUp(now: number) {
    this.packed = true;
    this.guess = null;
    if (this.shown.phase === 'idle' || this.shown.phase === 'reel') return;
    Object.assign(this.shown, { what: null, fish: -1 });
    this.turn('reel', now);
  }

  /**
   * Takes the server's `line`, whose phase began at local time `began`, and the last input the
   * server has answered.
   */
  update(line: Line, began: number, now: number, ack = -1) {
    const refused = this.settle(line, now, ack);
    if (!this.guess && !this.packed) this.accept(line, began, now, refused);
    this.fresh = false;
    this.play(now);
    this.shown.age = Math.max(0, now - this.since);
  }

  /** Drops the guess once the server's line has caught up with it; true if the server refused it. */
  private settle(line: Line, now: number, ack: number): boolean {
    if (!this.guess) return false;
    const answered = ack >= this.guess.seq;
    const { phase } = line;
    const agrees =
      this.shown.phase === 'reel'
        ? phase === 'reel' || (answered && phase === 'idle')
        : phase === 'fly' || phase === 'wait' || phase === 'bite';
    if (!agrees && !answered && now - this.guess.at < GIVE_UP_MS) return false;
    this.guess = null;
    if (!agrees) this.shown.what = null;
    return !agrees;
  }

  private accept(line: Line, began: number, now: number, refused: boolean) {
    const { shown } = this;
    const was = shown.phase;
    const phase = line.phase;
    if (was === phase) {
      if (phase === 'wait' || phase === 'bite') shown.fish = line.fish;
      if (phase !== 'reel' || line.catch) shown.what = phase === 'reel' ? line.catch : null;
      if (this.fresh) this.since = began;
      return;
    }
    // The picture may already have finished what the server is still counting down.
    if (was === 'wait' && phase === 'fly') return;
    if (was === 'idle' && phase === 'reel' && !this.fresh && now - began > REEL_MS / 2) return;
    if (was === 'reel' && !refused && phase === 'idle' && now - this.since < REEL_MS && !this.fresh)
      return;
    if (was === 'fly' && phase === 'wait' && now - this.since < FLY_MS && !this.fresh) return;

    const quiet = this.fresh;
    if (!quiet && was === 'reel' && shown.what) this.tell('caught');
    if (phase === 'fly' || phase === 'wait' || phase === 'bite') {
      shown.x = line.x;
      shown.z = line.z;
    }
    if (phase === 'reel') shown.what = line.catch;
    else {
      shown.what = null;
      shown.fish = line.fish;
    }
    this.turn(phase, began);
    if (quiet) return;
    if (phase === 'fly') this.tell('cast');
    else if (phase === 'wait') this.tell(was === 'bite' || refused ? 'miss' : 'land');
    else if (phase === 'bite') this.tell('bite');
    else if (phase === 'reel') this.tell(shown.what ? 'strike' : 'pull');
  }

  /** Lets a cast land and a line come in by the picture's own clock. */
  private play(now: number) {
    const { shown } = this;
    const age = now - this.since;
    if (shown.phase === 'fly' && age >= FLY_MS) {
      this.turn('wait', this.since + FLY_MS);
      this.tell('land');
    } else if (shown.phase === 'reel' && age >= REEL_MS && !this.guess) {
      if (shown.what) this.tell('caught');
      shown.what = null;
      shown.fish = -1;
      this.turn('idle', this.since + REEL_MS);
    }
  }
}

/** Local time at which server tick `tick` is on screen, when `shownTick` is at `now`. */
export const localTime = (tick: number, shownTick: number, now: number) =>
  now - (shownTick - tick) * TICK_MS;
