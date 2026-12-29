import type { Kind } from '../server/game/model.js';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the work goes on the canvas. */
export interface Bench {
  tall: boolean;
  /** One px of the 700 × 390 window the smithy is drawn for. */
  u: number;
  /** The middle of the metal, and where it begins. */
  y: number;
  x: number;
  long: number;
  /** The gauge over it. */
  gauge: Box;
  /** The pot of the first step: the middle of its mouth. */
  pot: { x: number; y: number };
}

/** The metal's length on the bench as a share of the longest: heads of axes and hammers are short. */
const SPAN: Record<Kind, number> = {
  dao: 0.8,
  kiem: 1,
  giao: 0.8,
  riu: 0.46,
  bua: 0.44,
  'dai-dao': 0.92,
};

export function bench(
  w: number,
  h: number,
  hub: { width: number; height: number },
  kind: Kind,
): Bench {
  const tall = h > w;
  const u = tall ? Math.min(w / 390, h / 700) : Math.min(w / 700, h / 390);
  const most = tall ? w * 0.86 : Math.min(w * 0.64, h * 1.25);
  const long = most * SPAN[kind];
  const y = h * (tall ? 0.46 : 0.5);
  const wide = Math.min(w - 40, 380 * u);
  return {
    tall,
    u,
    y,
    x: (w - long) / 2,
    long,
    gauge: {
      x: (w - wide) / 2,
      y: Math.max(tall ? hub.height + 62 : 56, h * 0.16),
      w: wide,
      h: 22 * u,
    },
    pot: { x: w / 2, y: h * (tall ? 0.46 : 0.47) },
  };
}

/** Where a point of the window lies on the metal, in thousandths of its length; null when beside it. */
export function along(at: Bench, x: number): number | null {
  const share = (x - at.x) / at.long;
  return share < -0.08 || share > 1.08 ? null : Math.round(Math.min(1, Math.max(0, share)) * 1000);
}
