/** Caro's images (`node scripts/caro-art.mjs`) and canvases to draw them on. */
import type { Mark } from '../server/game/model.js';

/** The pens' sheet, as `PEN` in `scripts/caro-art.mjs`: a row per lean, the red pen's first. */
export const PEN = { w: 640, h: 72, long: 600, tip: 20, leans: 12, most: (66 * Math.PI) / 180 };
/** How long a pen is for its thickness, and where its outline is widest. */
export const PEN_THICK = 0.09;
export const penRow = (mark: Mark, lean: number) =>
  (mark === 'X' ? 0 : PEN.leans) +
  Math.round((Math.min(PEN.most, Math.max(0, lean)) / PEN.most) * (PEN.leans - 1));

export interface Sprites {
  desk: HTMLImageElement | null;
  pens: HTMLImageElement | null;
}

async function image(url: string) {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Loads the images; the Game goes on without one that fails. */
export async function loadSprites(): Promise<Sprites> {
  const [desk, pens] = await Promise.all([
    image(new URL('../assets/desk.webp', import.meta.url).href),
    image(new URL('../assets/pens.webp', import.meta.url).href),
  ]);
  return { desk, pens };
}

/** A canvas to paint on, in whole pixels. */
export function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  return { canvas, ctx };
}
