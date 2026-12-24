/** Cờ Vây's sprites: rendered by `scripts/co-vay-art.mjs`, whose sheet layouts these mirror, and cut here
 * to the size the board has on screen. */
import boardUrl from '../assets/board.webp';
import bowlShadowsUrl from '../assets/bowl-shadows.webp';
import bowlsUrl from '../assets/bowls.webp';
import leavesUrl from '../assets/leaves.webp';
import shadowUrl from '../assets/shadow.webp';
import stonesUrl from '../assets/stones.webp';
import tumbleUrl from '../assets/tumble.webp';

interface Cell {
  /** In steps; what stands there has its foot in the middle. */
  w: number;
  h: number;
}
export const STONE: Cell = { w: 1, h: 1 };
export const SHADOW: Cell = { w: 2, h: 2 };
export const BOARD = { w: 20, h: 20, half: 9.94 };
export const BOWL: Cell = { w: 6.8, h: 6.8 };
export const BOWL_SHADOW: Cell = { w: 10.4, h: 10.4 };
/** The sheets' columns: skins at rest, steps of half a turn. */
export const SKINS = 4;
export const TURNS = 8;
export const LEAVES = 3;

async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/** `source` at `width` × `height`, halved step by step so that nothing shimmers. */
function shrink(source: HTMLImageElement, width: number, height: number) {
  let from: CanvasImageSource = source;
  let [w, h] = [source.width, source.height];
  while (w > width * 2) {
    const half = surface(w / 2, h / 2);
    half.ctx.drawImage(from, 0, 0, w, h, 0, 0, half.canvas.width, half.canvas.height);
    [from, w, h] = [half.canvas, half.canvas.width, half.canvas.height];
  }
  const out = surface(width, height);
  out.ctx.drawImage(from, 0, 0, w, h, 0, 0, out.canvas.width, out.canvas.height);
  return out.canvas;
}

/** One size of the stones and their shadow. */
export interface Cut {
  /** Pixels per step. */
  step: number;
  w: number;
  h: number;
  stones: HTMLCanvasElement;
  tumble: HTMLCanvasElement;
  shadowW: number;
  shadowH: number;
  shadow: HTMLCanvasElement;
}

export class Sprites {
  private constructor(
    private readonly stones: HTMLImageElement,
    private readonly tumble: HTMLImageElement,
    private readonly shadow: HTMLImageElement,
    readonly board: HTMLImageElement,
    readonly bowls: HTMLImageElement,
    readonly bowlShadows: HTMLImageElement,
    readonly leaves: HTMLImageElement,
  ) {}

  static async load() {
    const [stones, tumble, shadow, board, bowls, bowlShadows, leaves] = await Promise.all([
      load(stonesUrl),
      load(tumbleUrl),
      load(shadowUrl),
      load(boardUrl),
      load(bowlsUrl),
      load(bowlShadowsUrl),
      load(leavesUrl),
    ]);
    return new Sprites(stones, tumble, shadow, board, bowls, bowlShadows, leaves);
  }

  /** The stones and their shadow at `step` pixels per step, each cell a whole number of pixels. */
  cut(step: number): Cut {
    const [w, h] = [Math.round(STONE.w * step), Math.round(STONE.h * step)];
    const [shadowW, shadowH] = [Math.round(SHADOW.w * step), Math.round(SHADOW.h * step)];
    return {
      step,
      w,
      h,
      stones: shrink(this.stones, w * SKINS, h * 2),
      tumble: shrink(this.tumble, w * TURNS, h * 2),
      shadowW,
      shadowH,
      shadow: shrink(this.shadow, shadowW, shadowH),
    };
  }
}
