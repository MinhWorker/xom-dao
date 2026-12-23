/** Handwriting: every mark, line and doodle as strokes of a pen, in cells around their middle. */
import type { Mark } from '../server/game/model.js';
import { clamp, ease, hop } from './motion.js';

/** Points along a stroke: where, and how wide the ink is there. */
export type Stroke = readonly (readonly [x: number, y: number, width: number])[];

/** Strokes written one after another, and how long it takes. */
export interface Writing {
  strokes: readonly Stroke[];
  ms: number;
}

/** Numbers from 0 to 1 that are always the same for a seed. */
export function random(seed: number) {
  let s = (Math.abs(Math.trunc(seed)) % 2147483646) + 1;
  for (let i = 0; i < 3; i++) s = (s * 48271) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** The same cell is always written the same way. */
export const seedOf = ({ x, y }: { x: number; y: number }) => (x + 40) * 131 + (y + 40) * 7919;

const line = (n: number, at: (t: number) => readonly [number, number, number]): Stroke =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n));

/** A pen presses in the middle of a stroke and lifts off toward its end. */
const press = (t: number, width: number) =>
  width * (0.84 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) - 0.2 * t ** 6);

/** A nearly straight stroke, bowed sideways by `bow`. */
function straight(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bow: number,
  width: number,
  n = 14,
): Stroke {
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [-(y1 - y0) / long, (x1 - x0) / long];
  return line(n, (t) => {
    const b = bow * Math.sin(Math.PI * t);
    return [x0 + (x1 - x0) * t + nx * b, y0 + (y1 - y0) * t + ny * b, press(t, width)];
  });
}

const PEN = 0.122;
export const X_MS = 300;
export const O_MS = 280;
export const STRIKE_MS = 430;

/** An X or an O by hand, a little different in every cell. */
export function markOf(mark: Mark, seed: number): Writing {
  const r = random(seed);
  const j = (by: number) => (r() - 0.5) * 2 * by;
  if (mark === 'X') {
    const s = 0.295;
    return {
      ms: X_MS,
      strokes: [
        straight(-s + j(0.03), -s + j(0.035), s + j(0.035), s + j(0.03), j(0.035), PEN),
        straight(s + j(0.035), -s + j(0.035), -s + j(0.03), s + j(0.035), j(0.04), PEN),
      ],
    };
  }
  const [a, b, tilt] = [0.292 + j(0.016), 0.302 + j(0.016), j(0.5)];
  const from = -Math.PI / 2 + 0.35 + j(0.25);
  const round = Math.PI * 2 + 0.34 + j(0.14);
  const drift = 0.028 + r() * 0.022;
  return {
    ms: O_MS,
    strokes: [
      line(40, (t) => {
        const angle = from - round * t;
        const k = 1 + drift * (1 - 2 * t);
        const [u, v] = [a * k * Math.cos(angle), b * k * Math.sin(angle)];
        const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
        return [u * c - v * s, u * s + v * c, press(t, PEN)];
      }),
    ],
  };
}

/** The line through the five that won, from the middle of the first by `dx`, `dy` cells. */
export function strikeOf(dx: number, dy: number, seed: number): Writing {
  const r = random(seed);
  const long = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [(dx / long) * 0.46, (dy / long) * 0.46];
  const bow = (r() < 0.5 ? -1 : 1) * (0.05 + r() * 0.05);
  return { ms: STRIKE_MS, strokes: [straight(-ux, -uy, dx + ux, dy + uy, bow, 0.15, 40)] };
}

/** The pencil's ring around the last mark. */
export function ringOf(seed: number): Writing {
  const r = random(seed + 77);
  const from = -2.4 + r() * 0.8;
  const tilt = -0.35 + r() * 0.3;
  return {
    ms: 260,
    strokes: [
      line(44, (t) => {
        const angle = from + (Math.PI * 2 + 0.3) * t;
        const k = 1 + 0.05 * (t - 0.5);
        const [u, v] = [0.465 * k * Math.cos(angle), 0.435 * k * Math.sin(angle)];
        const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
        return [u * c - v * s, u * s + v * c, 0.042 * (1 - 0.3 * t)];
      }),
    ],
  };
}

const DOODLES = 4;
/** A little drawing for the winner: a star, a sun, a flower or a spiral. */
export function doodleOf(kind: number, seed: number): Writing {
  const r = random(seed + 991);
  const spin = (r() - 0.5) * 0.7;
  const w = 0.052;
  const dot = (angle: number, far: number): [number, number] => [
    Math.cos(angle + spin) * far,
    Math.sin(angle + spin) * far,
  ];
  switch (kind % DOODLES) {
    case 0: {
      const tips = Array.from({ length: 6 }, (_, i) => dot(-Math.PI / 2 + i * 0.8 * Math.PI, 0.36));
      return {
        ms: 420,
        strokes: [
          line(50, (t) => {
            const i = Math.min(4, Math.floor(t * 5));
            const k = t * 5 - i;
            const [a, b] = [tips[i] as [number, number], tips[i + 1] as [number, number]];
            return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, w];
          }),
        ],
      };
    }
    case 1: {
      const ray = (i: number): Stroke => {
        const a = (i / 7) * Math.PI * 2;
        const [x0, y0] = dot(a, 0.24);
        const [x1, y1] = dot(a, 0.37 + (i % 2) * 0.05);
        return straight(x0, y0, x1, y1, 0, w, 4);
      };
      return {
        ms: 480,
        strokes: [
          line(24, (t) => [...dot(t * 6.5, 0.15), w]),
          ...Array.from({ length: 7 }, (_, i) => ray(i)),
        ],
      };
    }
    case 2:
      return {
        ms: 440,
        strokes: [
          line(60, (t) => [...dot(t * Math.PI * 2, 0.24 + 0.12 * Math.sin(t * Math.PI * 10)), w]),
          line(12, (t) => [...dot(t * 6.6, 0.06), w]),
        ],
      };
    default:
      return {
        ms: 380,
        strokes: [line(48, (t) => [...dot(t * Math.PI * 5, 0.03 + 0.31 * t), w])],
      };
  }
}

/** The word "HOÀ" across the sheet, five cells wide: a writing for each pen in turn. */
export function drawWord(): Writing[] {
  const w = 0.2;
  const s = (x0: number, y0: number, x1: number, y1: number, bow = 0.03) =>
    straight(x0, y0, x1, y1, bow, w, 16);
  return [
    {
      ms: 520,
      strokes: [s(-2.4, -0.9, -2.45, 0.95), s(-1.35, -0.95, -1.3, 0.9), s(-2.4, 0, -1.3, -0.08)],
    },
    {
      ms: 380,
      strokes: [
        line(48, (t) => {
          const a = -1.2 - (Math.PI * 2 + 0.25) * t;
          const k = 1 + 0.05 * (1 - 2 * t);
          return [0.68 * k * Math.cos(a), 0.94 * k * Math.sin(a), press(t, w)];
        }),
      ],
    },
    {
      ms: 620,
      strokes: [
        s(1.95, -0.92, 1.25, 0.95, -0.04),
        s(1.95, -0.92, 2.6, 0.92, 0.04),
        s(1.52, 0.3, 2.35, 0.24),
        s(1.6, -1.6, 2.0, -1.28, 0.02),
      ],
    },
  ];
}

const lengthOf = (stroke: Stroke) => {
  let long = 0;
  for (let i = 1; i < stroke.length; i++) {
    const [a, b] = [stroke[i - 1] as Stroke[number], stroke[i] as Stroke[number]];
    long += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return long;
};

/** Of the time between two strokes, the pen spends this much moving, per cell. */
const LIFTED = 0.55;

const times = new WeakMap<Writing, { from: number; to: number }[]>();
/** When each stroke begins and ends, from 0 to 1 of the whole writing. */
export function timesOf(writing: Writing) {
  const known = times.get(writing);
  if (known) return known;
  let at = 0;
  const spans = writing.strokes.map((stroke, i) => {
    const before = writing.strokes[i - 1];
    if (before) {
      const [a, b] = [before[before.length - 1] as Stroke[number], stroke[0] as Stroke[number]];
      at += LIFTED * Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const from = at;
    at += lengthOf(stroke);
    return { from, to: at };
  });
  const scaled = spans.map(({ from, to }) => ({ from: from / at, to: to / at }));
  times.set(writing, scaled);
  return scaled;
}

/** How much of each stroke is on the paper at `t` (0 to 1) of the writing. */
export const inkAt = (writing: Writing, t: number) =>
  timesOf(writing).map(({ from, to }) => ease((t - from) / (to - from)));

/** A point of a stroke, `k` (0 to 1) along it. */
export function pointAt(stroke: Stroke, k: number): readonly [number, number, number] {
  const at = clamp(k) * (stroke.length - 1);
  const i = Math.min(stroke.length - 2, Math.floor(at));
  const [a, b] = [stroke[i] as Stroke[number], stroke[i + 1] as Stroke[number]];
  const u = at - i;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

/** Where the pen's tip is at `t`, and how far it is lifted (0 to 1) between two strokes. */
export function tipAt(writing: Writing, t: number): { x: number; y: number; up: number } {
  const spans = timesOf(writing);
  for (let i = 0; i < spans.length; i++) {
    const { from, to } = spans[i] as { from: number; to: number };
    const stroke = writing.strokes[i] as Stroke;
    if (t < from) {
      const before = writing.strokes[i - 1] as Stroke;
      const gap = spans[i - 1]?.to ?? 0;
      const k = (t - gap) / (from - gap);
      const [a, b] = [before[before.length - 1] as Stroke[number], stroke[0] as Stroke[number]];
      const u = ease(k);
      return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, up: hop(k) };
    }
    if (t <= to || i === spans.length - 1) {
      const [x, y] = pointAt(stroke, ease((t - from) / (to - from)));
      return { x, y, up: 0 };
    }
  }
  return { x: 0, y: 0, up: 0 };
}
