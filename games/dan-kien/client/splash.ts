/** `?splash`: a feast on its way home, which the Hub's art is made from (`scripts/splash.mjs`). */
import type { FloorView } from './scene.js';

export function stage(_view: FloorView) {
  document.body.setAttribute('data-ready', '');
}
