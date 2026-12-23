/** `?splash`: a staged board, which the Hub's art is made from (`scripts/splash.mjs`). */
import { flow } from '../server/game/circuit.js';
import { levelAt } from '../server/game/rules.js';
import type { BoardView } from './scene.js';

/** The level on show, half of it lit. */
const LEVEL = 33;

export function stage(view: BoardView) {
  document.body.classList.add('splash');
  view.room = {
    left: innerWidth * 0.4,
    right: innerWidth * 0.98,
    top: 20,
    bottom: innerHeight - 30,
  };
  const level = levelAt(LEVEL);
  const turns = level.cells.map((cell) => (cell.kind === 'box' ? cell.goal : 0));
  view.load(level, turns);
  view.power(flow(level, turns), { at: true });
  view.draw(0.016);
  document.body.setAttribute('data-ready', '');
}
