/** The curves things move by: pure, in seconds. */
export const clamp = (n: number, least = 0, most = 1) => Math.max(least, Math.min(most, n));
export const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
/** From 0 past 1 and back to it. */
export const spring = (t: number) => {
  const k = clamp(t);
  return 1 - Math.cos(k * 9) * Math.exp(-k * 5) * (1 - k);
};
/** Moves a value towards a goal, the same on every frame rate. */
export const ease = (from: number, to: number, dt: number, speed: number) =>
  Math.abs(to - from) < 1e-4 ? to : to + (from - to) * Math.exp(-dt * speed);
/** The shorter way round from one angle to another. */
export const turnTo = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};
/** A stone's height on its way, 0 to 1. */
export const lobbed = (t: number) => 4 * t * (1 - t);
