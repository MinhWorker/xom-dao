/** Cờ Vua's sprites: rendered by `scripts/co-vua-art.mjs`, whose sheet layouts these mirror, and cut
 * here to the size the board has on screen. */
import boardUrl from '../assets/board.webp';
import cupUrl from '../assets/cup.webp';
import fallUrl from '../assets/fall.webp';
import piecesUrl from '../assets/pieces.webp';
import shadowsUrl from '../assets/shadows.webp';
import tileUrl from '../assets/tile.webp';
import tumbleUrl from '../assets/tumble.webp';

/** The parallel view: on screen a height is `RISE` tall and a depth `DEPTH`, in squares. */
export const RISE = 0.6;
export const DEPTH = 0.8;

interface Cell {
  /** In squares; `foot` is how far the piece's foot stands above the bottom, `left` from the left. */
  w: number;
  h: number;
  foot: number;
  left: number;
}
export const PIECE: Cell = { w: 1.1, h: 1.6, foot: 0.42, left: 0.55 };
export const TUMBLE: Cell = { w: 2, h: 2, foot: 1, left: 1 };
export const TUMBLE_FRAMES = 12;
export const FALL: Cell = { w: 3.1, h: 1.9, foot: 0.5, left: 0.75 };
export const FALL_FRAMES = 16;
export const SHADOW: Cell = { w: 2.6, h: 1.8, foot: 0.75, left: 1.3 };
export const BOARD = { w: 9.1, h: 7.7, foot: 3.78, frame: 0.27 };
export const CUP = { w: 3.2, h: 2.7 };

const KINDS = 'pnbrqk';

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
export function shrink(
  source: CanvasImageSource,
  w: number,
  h: number,
  width: number,
  height: number,
) {
  let from = source;
  let [fw, fh] = [w, h];
  while (fw > width * 2) {
    const half = surface(fw / 2, fh / 2);
    half.ctx.drawImage(from, 0, 0, fw, fh, 0, 0, half.canvas.width, half.canvas.height);
    [from, fw, fh] = [half.canvas, half.canvas.width, half.canvas.height];
  }
  const out = surface(width, height);
  out.ctx.drawImage(from, 0, 0, fw, fh, 0, 0, out.canvas.width, out.canvas.height);
  return out.canvas;
}

/** One size of the upright pieces and their shadows. */
export interface Cut {
  /** Pixels per square. */
  step: number;
  w: number;
  h: number;
  pieces: HTMLCanvasElement;
  shadowW: number;
  shadowH: number;
  shadows: HTMLCanvasElement;
}

export class Sprites {
  private readonly solid: Uint8ClampedArray;
  private readonly solidW: number;
  private readonly solidH: number;

  constructor(
    readonly pieces: HTMLImageElement,
    readonly shadows: HTMLImageElement,
    readonly tumble: HTMLImageElement,
    readonly fall: HTMLImageElement,
    readonly board: HTMLImageElement,
    readonly tile: HTMLImageElement,
    readonly cup: HTMLImageElement,
  ) {
    const small = shrink(pieces, pieces.width, pieces.height, 6 * 44, 2 * 64);
    this.solidW = small.width;
    this.solidH = small.height;
    const ctx = small.getContext('2d') as CanvasRenderingContext2D;
    this.solid = ctx.getImageData(0, 0, small.width, small.height).data;
  }

  static async load() {
    const [pieces, shadows, tumble, fall, board, tile, cup] = await Promise.all(
      [piecesUrl, shadowsUrl, tumbleUrl, fallUrl, boardUrl, tileUrl, cupUrl].map(load),
    );
    return new Sprites(
      ...([pieces, shadows, tumble, fall, board, tile, cup] as ConstructorParameters<
        typeof Sprites
      >),
    );
  }

  /** The upright pieces and their shadows at `step` pixels per square, each cell a whole number of
   * pixels. */
  cut(step: number): Cut {
    const [w, h] = [Math.round(PIECE.w * step), Math.round(PIECE.h * step)];
    const [shadowW, shadowH] = [Math.round(SHADOW.w * step), Math.round(SHADOW.h * step)];
    return {
      step,
      w,
      h,
      pieces: shrink(this.pieces, this.pieces.width, this.pieces.height, w * 6, h * 2),
      shadowW,
      shadowH,
      shadows: shrink(this.shadows, this.shadows.width, this.shadows.height, shadowW * 6, shadowH),
    };
  }

  /** Whether `piece` covers the point `dx`, `dy` squares right of and below its foot. */
  covers(piece: string, dx: number, dy: number) {
    const u = (dx + PIECE.left) / PIECE.w;
    const v = (dy + PIECE.h - PIECE.foot) / PIECE.h;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    const x = Math.floor(((column(piece) + u) / 6) * this.solidW);
    const y = Math.floor(((row(piece) + v) / 2) * this.solidH);
    return (this.solid[(y * this.solidW + x) * 4 + 3] ?? 0) > 90;
  }
}

/** Where a piece stands in the sheets: a column per kind, White's row above Black's. */
export const column = (piece: string) => KINDS.indexOf(piece.toLowerCase());
export const row = (piece: string) => (piece === piece.toLowerCase() ? 1 : 0);
