const MINUTE_MS = 60_000;
/** Failures are forgotten this long after the last one. */
const FORGET_MS = 24 * 60 * MINUTE_MS;
const LONGEST_WAIT_MS = 60 * MINUTE_MS;
const PRUNE_MS = 60 * MINUTE_MS;

/** Wrong passwords allowed before the first wait. */
const FREE_TRIES = {
  /** From one address on one account: someone who forgot their password, or is guessing it. */
  pair: 5,
  /** From one address on any account: many accounts tried from one place. */
  address: 30,
  /** On one account from anywhere. Loose, so a stranger alone cannot keep its owner out. */
  account: 30,
};

interface Failures {
  count: number;
  last: number;
  /** No try is let through before this. */
  until: number;
}

/**
 * Slows down guessing passwords: after the free tries, each wrong one makes the next wait twice as
 * long, from a minute up to an hour. Kept in memory, which is enough for the one server instance.
 */
export class LoginGuard {
  private readonly failures = new Map<string, Failures>();
  private pruned = Date.now();

  /** How long until a try is let through, in ms; 0 when it is now. */
  wait(username: string, ip: string): number {
    const now = Date.now();
    this.prune(now);
    const until = this.keys(username, ip).map(([key]) => this.failures.get(key)?.until ?? 0);
    return Math.max(0, ...until.map((time) => time - now));
  }

  /**
   * Counts a try as wrong before its password is checked, so tries sent all at once count too.
   * Call the returned function when the password was right.
   */
  take(username: string, ip: string): () => void {
    const now = Date.now();
    const undo = this.keys(username, ip).map(([key, free]) => {
      const entry = this.failures.get(key) ?? { count: 0, last: now, until: 0 };
      const before = entry.until;
      entry.count++;
      entry.last = now;
      if (entry.count >= free) {
        entry.until = now + Math.min(MINUTE_MS * 2 ** (entry.count - free), LONGEST_WAIT_MS);
      }
      const { until } = entry;
      this.failures.set(key, entry);
      return () => {
        entry.count--;
        if (entry.until === until) entry.until = before;
      };
    });
    return () => {
      for (const step of undo) step();
      this.failures.delete(pairKey(username, ip));
    };
  }

  private keys(username: string, ip: string): [key: string, free: number][] {
    return [
      [pairKey(username, ip), FREE_TRIES.pair],
      [`address ${ip}`, FREE_TRIES.address],
      [`account ${short(username)}`, FREE_TRIES.account],
    ];
  }

  private prune(now: number) {
    if (now - this.pruned < PRUNE_MS) return;
    this.pruned = now;
    for (const [key, { count, last }] of this.failures) {
      if (count <= 0 || now - last > FORGET_MS) this.failures.delete(key);
    }
  }
}

/** No account has a username over 20 characters, so a longer one need not be kept whole. */
const short = (username: string) => username.slice(0, 21);
const pairKey = (username: string, ip: string) => `pair ${ip} ${short(username)}`;
