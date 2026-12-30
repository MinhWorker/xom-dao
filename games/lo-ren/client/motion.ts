/** Curves of a fight, over seconds. */

const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const ease = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** A blow that lands at `at`: how far the arm is drawn back (0 to 1) and how far it has gone through. */
export function swing(now: number, at: number): { back: number; through: number; lunge: number } {
  const t = now - at;
  if (t < -0.34 || t > 0.34) return { back: 0, through: 0, lunge: 0 };
  if (t < -0.08)
    return { back: ease((t + 0.34) / 0.2), through: 0, lunge: -0.18 * ease((t + 0.34) / 0.2) };
  if (t < 0) {
    const k = (t + 0.08) / 0.08;
    return { back: 1 - k, through: k, lunge: -0.18 + 1.18 * k };
  }
  const k = ease(t / 0.34);
  return { back: 0, through: 1 - k, lunge: 1 - k };
}

/** The nearest blow of `all` to `now`, by time. */
export function nearest<T extends { at: number }>(all: readonly T[], now: number): T | null {
  let best: T | null = null;
  for (const it of all) if (!best || Math.abs(it.at - now) < Math.abs(best.at - now)) best = it;
  return best;
}
