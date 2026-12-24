/** The picture on the Hub's card (`?splash`, taken by `scripts/splash.mjs`): the subject keeps to the
 * right, as the Game's name goes over the left. */
import type { GeneralId } from '../server/game/generals.js';
import type { Painter } from './painter.js';

export function splash(_painter: Painter) {
  const cast: GeneralId[] = ['quan-vu', 'lu-bo'];
  void cast;
}
