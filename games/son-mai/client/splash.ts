/** `?splash`: a tray about to reach 2048, which the Hub's art is made from (`scripts/splash.mjs`). */
import { paintPond } from './art.js';
import type { Layout } from './layout.js';
import type { BoardView } from './scene.js';

const BOARD = [3, 6, 9, 12, 5, 11, 10, 7, 2, 8, 4, 9, 1, 0, 6, 3];

export function stage(view: BoardView, back: HTMLCanvasElement) {
  document.body.classList.add('splash');
  const [w, h] = [innerWidth, innerHeight];
  const side = h * 1.12;
  const frame = side * 0.03;
  const gap = side * 0.018;
  const layout: Layout = {
    tall: false,
    tray: { x: w * 0.665 - side / 2, y: (h - side) / 2, w: side, h: side },
    frame,
    gap,
    cell: (side - 2 * frame - 5 * gap) / 4,
    sums: { x: 0, y: 0, w: 0, h: 0 },
    tools: { x: 0, y: 0, w: 0, h: 0 },
  };
  back.width = w;
  back.height = h;
  paintPond(back.getContext('2d') as CanvasRenderingContext2D, w, h, layout);
  view.resize(layout);
  view.set(BOARD, 'still');
  view.burst(5, 11, 1.6);
  for (let i = 0; i < 9; i++) view.draw(1 / 60);
  document.body.setAttribute('data-ready', '');
}
