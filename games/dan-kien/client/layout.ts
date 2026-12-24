/** How the floor lies in the window: a tall window turns it a quarter, the nest at the bottom. */
import { MAP } from '../server/game/content.js';

export interface Layout {
  w: number;
  h: number;
  tall: boolean;
  /** Pixels per unit of the map. */
  scale: number;
  /** The map's middle on the screen. */
  cx: number;
  cy: number;
}

/** Room left for the buttons over and under the floor, or beside it. */
const EDGE = { long: 62, short: 6 };

export function layoutOf(w: number, h: number): Layout {
  const tall = h > w;
  const long = tall ? h : w;
  const short = tall ? w : h;
  const scale = Math.min((long - EDGE.long) / MAP.w, (short - EDGE.short) / MAP.h);
  // What is left over goes to the side of the nest, where the buttons are.
  const spare = Math.max(0, long - MAP.w * scale) / 2;
  const lean = Math.min(spare, 28);
  return {
    ...{ w, h, tall, scale },
    cx: tall ? w / 2 : w / 2 + lean,
    cy: tall ? h / 2 - lean : h / 2,
  };
}

export function toScreen({ tall, scale, cx, cy }: Layout, x: number, y: number) {
  const dx = (x - MAP.w / 2) * scale;
  const dy = (y - MAP.h / 2) * scale;
  return tall ? { x: cx + dy, y: cy - dx } : { x: cx + dx, y: cy + dy };
}

export function toMap({ tall, scale, cx, cy }: Layout, px: number, py: number) {
  const dx = (px - cx) / scale;
  const dy = (py - cy) / scale;
  return tall
    ? { x: MAP.w / 2 - dy, y: MAP.h / 2 + dx }
    : { x: MAP.w / 2 + dx, y: MAP.h / 2 + dy };
}
