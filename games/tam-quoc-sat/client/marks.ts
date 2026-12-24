/** Where each brush mark is on `fx.webp` (px of 2048), as painted by `scripts/lib/tam-quoc-sat-fx.mjs`, and
 * each card's picture on `pictures.webp`. */
import { KINDS, type Kind } from '../server/game/cards.js';

export const FX_SIZE = 2048;
export const MARKS = {
  slash: [0, 0, 1024, 512],
  ring: [1024, 0, 512, 512],
  rays: [1536, 0, 512, 512],
  bagua: [0, 512, 512, 512],
  crack: [512, 512, 512, 512],
  smoke: [1024, 512, 256, 256],
  puff: [1280, 512, 256, 256],
  splat: [1024, 768, 256, 256],
  drops: [1280, 768, 256, 256],
  flame: [1536, 512, 256, 512],
  blaze: [1792, 512, 256, 512],
  stroke: [0, 1024, 1024, 256],
  bolt: [1024, 1024, 1024, 256],
  curtain: [0, 1280, 512, 768],
  band: [512, 1280, 1024, 384],
  gust: [512, 1664, 1024, 384],
  petal: [1536, 1280, 128, 128],
  spark: [1664, 1280, 128, 128],
  glow: [1792, 1280, 128, 128],
  shard: [1920, 1280, 128, 128],
  star: [1536, 1408, 128, 128],
  grain: [1664, 1408, 128, 128],
  dust: [1792, 1408, 128, 128],
  leaf: [1920, 1408, 128, 128],
  seal: [1536, 1536, 512, 512],
} as const;
export type Mark = keyof typeof MARKS;

const ORDER = Object.keys(KINDS) as Kind[];
/** A card's place among the 5×5 faces of `cards.webp`; the back is the last. */
export const cellOf = (kind: Kind | null) => (kind ? ORDER.indexOf(kind) : 24);

/** The part of a texture (0 to 1) a sprite shows. */
export function partOf(name: Mark | Kind): { sheet: 0 | 1; uv: [number, number, number, number] } {
  if (name in MARKS) {
    const [x, y, w, h] = MARKS[name as Mark];
    return {
      sheet: 0,
      uv: [x / FX_SIZE, y / FX_SIZE, (x + w) / FX_SIZE, (y + h) / FX_SIZE],
    };
  }
  const i = ORDER.indexOf(name as Kind);
  const x = i % 6;
  const y = Math.floor(i / 6);
  return { sheet: 1, uv: [x / 6, y / 4, (x + 1) / 6, (y + 1) / 4] };
}
