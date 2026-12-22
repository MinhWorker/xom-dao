/** Cờ Vây's sprites: rendered by `scripts/co-vay-art.mjs`, whose sheet layouts these mirror, and cut here
 * to the size the board has on screen. */
import boardUrl from '../assets/board.webp';
import bowlShadowsUrl from '../assets/bowl-shadows.webp';
import bowlsUrl from '../assets/bowls.webp';
import leavesUrl from '../assets/leaves.webp';
import rocksUrl from '../assets/rocks.webp';
import shadowUrl from '../assets/shadow.webp';
import stonesUrl from '../assets/stones.webp';
import tumbleUrl from '../assets/tumble.webp';

/** The parallel view: on screen a height is `RISE` tall and a depth `DEPTH`, in steps. */
export const RISE = 0.475;
export const DEPTH = 0.88;

interface Cell {
  /** In steps; `foot` is how far the foot stands above the bottom. */
  w: number;
  h: number;
  foot: number;
}
export const STONE: Cell = { w: 1, h: 0.96, foot: 0.4 };
export const SHADOW: Cell = { w: 2, h: 1.8, foot: 0.9 };
export const BOARD = { w: 20.2, h: 18.4, foot: 9.4, half: 9.98, tall: 1.05 };
export const BOWL: Cell = { w: 6.8, h: 7.8, foot: 3 };
export const BOWL_SHADOW: Cell = { w: 10.4, h: 8.4, foot: 4.2 };
export const ROCKS: Cell = { w: 5.4, h: 4.8, foot: 1.7 };
/** A stone's height, and the sheets' columns: skins at rest, steps of half a turn. */
export const TALL = 0.36;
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
    readonly rocks: HTMLImageElement,
    readonly leaves: HTMLImageElement,
  ) {}

  static async load() {
    const [stones, tumble, shadow, board, bowls, bowlShadows, rocks, leaves] = await Promise.all([
      load(stonesUrl),
      load(tumbleUrl),
      load(shadowUrl),
      load(boardUrl),
      load(bowlsUrl),
      load(bowlShadowsUrl),
      load(rocksUrl),
      load(leavesUrl),
    ]);
    return new Sprites(stones, tumble, shadow, board, bowls, bowlShadows, rocks, leaves);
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
