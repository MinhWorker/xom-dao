/** The arithmetic of numbers on the move: what is shown while goods and money are still in the air. */

/** Shows each amount late: what is on its way is held back, and changes are counted up or down to. */
export class Tally<K extends string> {
  private readonly truth = new Map<K, number>();
  private readonly flying = new Map<K, number>();
  private readonly seen = new Map<K, number>();

  /** What there is now. */
  set(key: K, amount: number) {
    this.truth.set(key, amount);
    if (!this.seen.has(key)) this.seen.set(key, this.due(key));
  }

  /** `n` more are on their way and do not show yet. */
  send(key: K, n: number) {
    this.flying.set(key, (this.flying.get(key) ?? 0) + n);
  }

  land(key: K, n: number) {
    this.flying.set(key, Math.max(0, (this.flying.get(key) ?? 0) - n));
  }

  shown(key: K): number {
    return this.seen.get(key) ?? 0;
  }

  /** Counts on; whether anything shown changed. */
  step(dt: number): boolean {
    let moved = false;
    for (const key of this.truth.keys()) {
      const now = this.shown(key);
      const to = this.due(key);
      if (now === to) continue;
      moved = true;
      const left = to - now;
      const next = now + left * Math.min(1, dt * 9);
      this.seen.set(key, Math.abs(to - next) < Math.max(0.6, Math.abs(to) * 0.002) ? to : next);
    }
    return moved;
  }

  /** Forgets all that moves and shows what there is. */
  snap() {
    this.flying.clear();
    for (const [key, amount] of this.truth) this.seen.set(key, amount);
  }

  private due(key: K) {
    return Math.max(0, (this.truth.get(key) ?? 0) - (this.flying.get(key) ?? 0));
  }
}

/** Turns many small changes of one thing into few: the first shows at once, the next ones together. */
export class Pool<T> {
  private readonly held = new Map<string, { n: number; more: T; wait: number }>();

  /** `rest`: seconds between two showings of the same key. */
  constructor(private readonly rest: number) {}

  add(key: string, n: number, more: T) {
    const held = this.held.get(key);
    if (held) {
      held.n += n;
      held.more = more;
    } else this.held.set(key, { n, more, wait: 0 });
  }

  /** What is due to show now. */
  step(dt: number): { key: string; n: number; more: T }[] {
    const due: { key: string; n: number; more: T }[] = [];
    for (const [key, held] of this.held) {
      held.wait -= dt;
      if (held.wait > 0) continue;
      if (held.n > 0) {
        due.push({ key, n: held.n, more: held.more });
        held.n = 0;
        held.wait = this.rest;
      } else this.held.delete(key);
    }
    return due;
  }

  clear() {
    this.held.clear();
  }
}
