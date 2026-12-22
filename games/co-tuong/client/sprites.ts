/** Cờ Tướng's sprites: rendered by `scripts/co-tuong-art.mjs`, whose sheet layouts these mirror, and cut
 * here to the size the board has on screen. */
import boardUrl from '../assets/board.webp';
import facesHanUrl from '../assets/faces-han.webp';
import facesVietUrl from '../assets/faces-viet.webp';
import matUrl from '../assets/mat.webp';
import piecesHanUrl from '../assets/pieces-han.webp';
import piecesVietUrl from '../assets/pieces-viet.webp';
import riverUrl from '../assets/river.webp';
import shadowUrl from '../assets/shadow.webp';
import teaUrl from '../assets/tea.webp';

/** The parallel view: on screen a height is `RISE` tall and a depth `DEPTH`, in steps. */
export const RISE = 0.51;
export const DEPTH = 0.86;

interface Cell {
  /** In steps; `foot` is how far the piece's foot stands above the bottom. */
  w: number;
  h: number;
  foot: number;
}
export const PIECE: Cell = { w: 1, h: 1.08, foot: 0.45 };
export const SHADOW: Cell = { w: 1.7, h: 1.5, foot: 0.75 };
/** A disc's radius and height, how high its lacquered part goes, and a cell of its face. */
export const DISC = { r: 0.44, tall: 0.3, lacquer: 0.205, face: 0.9 };
export const BOARD = { w: 9.6, h: 9.36, foot: 4.74, x: 4.72, z: 5.22 };
export const RIVER = { w: 2.4, h: 0.8 };
export const TEA = { w: 3.8, h: 3.7, foot: 1.6 };

export type Labels = 'han' | 'viet';
const KINDS = 'kabnrcp';
const COLUMNS = 7;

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

/** One size of the pieces at rest and their shadow. */
export interface Cut {
  /** Pixels per step. */
  step: number;
  labels: Labels;
  w: number;
  h: number;
  pieces: HTMLCanvasElement;
  shadowW: number;
  shadowH: number;
  shadow: HTMLCanvasElement;
}

export class Sprites {
  private constructor(
    private readonly pieces: Record<Labels, HTMLImageElement>,
    readonly faces: Record<Labels, HTMLImageElement>,
    private readonly shadow: HTMLImageElement,
    readonly board: HTMLImageElement,
    readonly river: HTMLImageElement,
    readonly mat: HTMLImageElement,
    readonly tea: HTMLImageElement,
  ) {}

  static async load() {
    const [han, viet, facesHan, facesViet, shadow, board, river, mat, tea] = (await Promise.all(
      [
        piecesHanUrl,
        piecesVietUrl,
        facesHanUrl,
        facesVietUrl,
        shadowUrl,
        boardUrl,
        riverUrl,
        matUrl,
        teaUrl,
      ].map(load),
    )) as [
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
      HTMLImageElement,
    ];
    return new Sprites(
      { han, viet },
      { han: facesHan, viet: facesViet },
      shadow,
      board,
      river,
      mat,
      tea,
    );
  }

  /** The pieces and their shadow at `step` pixels per step, each cell a whole number of pixels. */
  cut(step: number, labels: Labels): Cut {
    const [w, h] = [Math.round(PIECE.w * step), Math.round(PIECE.h * step)];
    const [shadowW, shadowH] = [Math.round(SHADOW.w * step), Math.round(SHADOW.h * step)];
    return {
      step,
      labels,
      w,
      h,
      pieces: shrink(this.pieces[labels], w * COLUMNS, h * 2),
      shadowW,
      shadowH,
      shadow: shrink(this.shadow, shadowW, shadowH),
    };
  }
}

/** Where a piece is in the sheets: a column per kind, Red's row above Black's. */
export const column = (piece: string) => KINDS.indexOf(piece.toLowerCase());
export const row = (piece: string) => (piece === piece.toLowerCase() ? 1 : 0);
/** The blank underside's column in the faces' sheet. */
export const BLANK = COLUMNS;
