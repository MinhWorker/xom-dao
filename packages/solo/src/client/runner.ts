import {
  type Batch,
  MAX_BATCH_INPUTS,
  MAX_BATCH_TICKS,
  type Run,
  replay,
  type SoloGame,
  type TimedInput,
} from '../game.js';

/** After an input the server hears of it this soon (ms); without one it is told this often. */
const FLUSH_MS = 300;
const QUIET_FLUSH_MS = 2000;
/** While paused, a sign of life this often: a Match nobody plays for 5 minutes is dropped. */
const PAUSED_FLUSH_MS = 60_000;
const RETRY_MS = 1000;
/** Between two messages when catching up, under the server's 10 moves a second. */
const CATCH_UP_MS = 130;
/** The most time one frame plays out (ms): after a longer stop the run goes on from where it was. */
const MAX_FRAME_MS = 100;

export interface SoloRunnerDeps<Event> {
  /** Sends a batch to the server; missing for a run played with no server. */
  send?(batch: Batch<unknown>): Promise<unknown>;
  onEvent?(event: Event): void;
  /** The server's copy differed and replaced this one: draw the state from scratch. */
  onReset?(): void;
  /** The most time one `advance` plays out (ms), instead of `MAX_FRAME_MS`. */
  maxFrameMs?: number;
}

/**
 * Plays a `SoloGame` in the browser. `advance` runs the ticks a frame is due, `act` adds an input
 * to the next tick, and what was played goes to the server in batches. Whatever the server
 * says is the truth: `receive` compares its copy at the tick of the last batch and, should they
 * differ, starts over from the server's and plays the ticks since again.
 */
export class SoloRunner<State, Input, Options, Event> {
  paused = false;
  /** The Hub's menu is open or the guide is being read: nothing passes, and an input waits for the first tick after it. */
  held = false;
  private run: Run<State> | null = null;
  private log: TimedInput<Input>[] = [];
  private queued: Input[] = [];
  /** Up to which tick the server has the run. */
  private acked = 0;
  /** What this copy was at the end of the last batch, as JSON. */
  private check: { tick: number; json: string } | null = null;
  private owed = 0;
  private sending = false;
  private sinceFlush = 0;
  private wait = 0;
  private closed = false;
  /** Counts the runs played: an answer to an earlier one's batch says nothing of this one. */
  private runs = 0;

  constructor(
    private readonly game: SoloGame<State, Input, Options, Event>,
    private readonly deps: SoloRunnerDeps<Event> = {},
  ) {}

  get state(): State | null {
    return this.run?.state ?? null;
  }

  get tick() {
    return this.run?.tick ?? 0;
  }

  get seed() {
    return this.run?.seed ?? null;
  }

  get over() {
    return this.run !== null && this.game.over(this.run.state);
  }

  /** How far into the next tick the clock is, 0 to 1: draw things that move that much further. */
  get alpha() {
    return this.paused || this.over ? 0 : (this.owed * this.game.tickRate) / 1000;
  }

  /** The server has everything played so far. */
  get settled() {
    return !this.deps.send || (this.run !== null && this.acked >= this.run.tick);
  }

  /** Plays on from a run, fresh or under way. */
  load(run: Run<State>) {
    this.runs++;
    this.sending = false;
    this.run = structuredClone(run);
    this.log = [];
    this.queued = [];
    this.acked = run.tick;
    this.check = null;
    this.owed = 0;
    this.sinceFlush = 0;
    this.wait = 0;
    this.closed = false;
  }

  /** Forgets the run: the next one from the server is played whatever it is. */
  clear() {
    this.run = null;
    this.paused = false;
  }

  /** The Match is over on the server: nothing more is sent. */
  close() {
    this.closed = true;
  }

  /**
   * The server's copy arrived. Returns whether it is of another run than the one being played,
   * which it then replaces.
   */
  receive(theirs: Run<State>): boolean {
    const mine = this.run;
    if (!mine || mine.seed !== theirs.seed || theirs.tick > mine.tick) {
      this.load(theirs);
      return true;
    }
    if (theirs.tick < this.acked) return false;
    this.confirm(theirs.tick);
    if (this.check?.tick !== theirs.tick) return false;
    if (this.check.json !== JSON.stringify(theirs.state)) {
      const to = mine.tick;
      this.run = structuredClone(theirs);
      replay(this.game, this.run, { to, inputs: this.log });
      this.deps.onReset?.();
    }
    this.check = null;
    return false;
  }

  /** Adds an input to the next tick; ignored while paused and after the end. */
  act(input: Input): boolean {
    if (!this.run || this.paused || this.over) return false;
    this.queued.push(input);
    return true;
  }

  /** Runs the ticks `ms` of play are due, then tells the server when it is time. */
  advance(ms: number) {
    const run = this.run;
    if (!run) return;
    if (!this.paused && !this.held && !this.game.over(run.state)) {
      this.owed += Math.min(ms, this.deps.maxFrameMs ?? MAX_FRAME_MS);
      const tickMs = 1000 / this.game.tickRate;
      while (this.owed >= tickMs && !this.game.over(run.state)) {
        this.owed -= tickMs;
        const inputs = this.queued.map((input): TimedInput<Input> => [run.tick, input]);
        this.queued = [];
        this.log.push(...inputs);
        replay(this.game, run, { to: run.tick + 1, inputs }, (e) => this.deps.onEvent?.(e));
      }
    }
    this.flush(ms);
  }

  private flush(ms: number) {
    const { run, deps } = this;
    if (!run || !deps.send || this.closed) return;
    this.sinceFlush += ms;
    this.wait -= ms;
    if (this.sending || this.wait > 0) return;
    const behind = run.tick - this.acked;
    const due =
      behind === 0
        ? !this.over && this.sinceFlush >= PAUSED_FLUSH_MS
        : this.over ||
          this.paused ||
          this.held ||
          behind > MAX_BATCH_TICKS ||
          this.sinceFlush >= (this.log.length ? FLUSH_MS : QUIET_FLUSH_MS);
    if (!due) return;
    const inputs = this.log.slice(0, MAX_BATCH_INPUTS);
    const cut = this.log[MAX_BATCH_INPUTS]?.[0] ?? Number.POSITIVE_INFINITY;
    const to = Math.min(run.tick, this.acked + MAX_BATCH_TICKS, cut);
    const batch = { from: this.acked, to, inputs: inputs.filter(([tick]) => tick < to) };
    this.check = to === run.tick ? { tick: to, json: JSON.stringify(run.state) } : null;
    this.sending = true;
    this.sinceFlush = 0;
    const { runs } = this;
    deps.send(batch).then(
      () => {
        if (this.runs !== runs) return;
        this.sending = false;
        this.confirm(to);
        this.wait = CATCH_UP_MS;
      },
      () => {
        if (this.runs !== runs) return;
        this.sending = false;
        this.wait = RETRY_MS;
      },
    );
  }

  private confirm(tick: number) {
    if (tick <= this.acked) return;
    this.acked = tick;
    this.log = this.log.filter(([at]) => at >= tick);
  }
}
