/** The finger's way across the floor, in as few points as the rules take. */
import { MOST_POINTS } from '../server/game/model.js';

/** Drops the points of a line that lie within `slack` of the straight way between those kept. */
export function thin(pts: readonly number[], slack: number): number[] {
  const n = pts.length / 2;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const spans: [number, number][] = [[0, n - 1]];
  while (spans.length) {
    const [from, to] = spans.pop() as [number, number];
    const ax = pts[from * 2] as number;
    const ay = pts[from * 2 + 1] as number;
    const dx = (pts[to * 2] as number) - ax;
    const dy = (pts[to * 2 + 1] as number) - ay;
    const all = dx * dx + dy * dy;
    let worst = slack;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const px = (pts[i * 2] as number) - ax;
      const py = (pts[i * 2 + 1] as number) - ay;
      const k = all ? Math.max(0, Math.min(1, (px * dx + py * dy) / all)) : 0;
      const far = Math.hypot(px - dx * k, py - dy * k);
      if (far > worst) {
        worst = far;
        at = i;
      }
    }
    if (at < 0) continue;
    keep[at] = 1;
    spans.push([from, at], [at, to]);
  }
  return pts.filter((_, i) => keep[i >> 1]);
}

/** A stroke as an input carries it: whole numbers, few enough. */
export function packed(pts: readonly number[]): number[] {
  let slack = 2;
  let out = thin(pts, slack);
  while (out.length > MOST_POINTS * 2) {
    slack *= 1.6;
    out = thin(pts, slack);
  }
  return out.map(Math.round);
}
