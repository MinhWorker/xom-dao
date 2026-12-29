/** From a drag to a pull on the sling, and what a hint shows. */

import { PULL } from '../server/game/model.js';
import { launchOf } from '../server/game/rules.js';

export interface Pull {
  x: number;
  y: number;
}

/** The px a full pull takes: a thumb's way, whatever the scale of the picture. */
export const drawLength = (width: number, height: number, metre: number) =>
  Math.max((PULL.most / 100) * metre * 1.25, Math.min(150, Math.min(width, height) * 0.3));

/** The pull (cm, whole) of a drag by `dx`, `dy` px, y down; no further than the sling goes. */
export function pullBy(dx: number, dy: number, length: number): Pull {
  const far = Math.hypot(dx, dy);
  if (far < 1) return { x: 0, y: 0 };
  const k = (Math.min(1, far / length) * PULL.most) / far;
  return { x: Math.round(dx * k) + 0, y: Math.round(-dy * k) + 0 };
}

/** A pull by keys: turned by `turn` degrees and `more` cm further. */
export function nudge(from: Pull, turn: number, more: number): Pull {
  const a = Math.atan2(from.y, from.x) + (turn * Math.PI) / 180;
  const far = Math.max(PULL.least, Math.min(PULL.most, Math.hypot(from.x, from.y) + more));
  return { x: Math.round(Math.cos(a) * far) + 0, y: Math.round(Math.sin(a) * far) + 0 };
}

/** Close enough to what the hint says: then exactly that. */
export const settle = (pull: Pull, hint: Pull | null): Pull =>
  hint && Math.hypot(pull.x - hint.x, pull.y - hint.y) <= 7 ? hint : pull;

/** Where a fruit is `ticks` after it was shot, if nothing is in its way. */
export function spotAfter(pull: Pull, ticks: number, wind: number): { x: number; y: number } {
  let { x, y, vx, vy } = launchOf(pull);
  for (let i = 0; i < ticks; i++) {
    vx += wind / 60;
    for (let k = 0; k < 2; k++) {
      vy -= 10 / 120;
      x += vx / 120;
      y += vy / 120;
    }
  }
  return { x, y };
}
