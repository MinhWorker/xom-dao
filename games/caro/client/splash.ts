/** `?splash`: the picture for the Hub's art (`npm run splash -- caro`): a won Match on the desk, seen
 * from a pupil's seat. */
import { grow, newBoard, place, winningLine } from '../server/game/board.js';
import type { Board, Point, State } from '../server/game/model.js';
import type { SceneView } from './scene.js';

/** X's and O's marks in turn; X makes five. */
const MARKS: Point[] = [
  [4, 4],
  [4, 3],
  [3, 5],
  [5, 5],
  [5, 3],
  [3, 3],
  [6, 6],
  [6, 4],
  [2, 6],
  [2, 4],
  [6, 2],
].map(([x, y]) => ({ x, y }) as Point);

export function splash(view: SceneView) {
  let board: Board = newBoard();
  for (const [i, p] of MARKS.entries()) board = grow(place(board, p, i % 2 ? 'O' : 'X'), p);
  const line = winningLine(board);
  const [w, h] = [4200, 3000];
  view.resize(
    w,
    h,
    {
      room: { x: 1490, y: 870, w: 1220, h: 1220 },
      long: 540,
      mine: { x: 2130, y: 1900, turn: -0.16 },
      theirs: { x: 1960, y: 1010, turn: 2.86 },
    },
    false,
  );
  view.settle(board);
  const state = { board, players: ['x', 'o'], turn: 'o', last: null, line, wins: {} } as State;
  if (line) view.win(state, line, true, 0, () => {});
  view.draw({ state, mine: null, aim: null, turn: null }, performance.now());

  for (const el of document.querySelectorAll<HTMLElement>('.table, #veil, #toast'))
    el.style.display = 'none';
  const { style } = view.canvas;
  style.inset = 'auto';
  style.width = `${w}px`;
  style.height = `${h}px`;
  style.left = `${1790 - w / 2}px`;
  style.top = `${600 - h / 2}px`;
  style.transform = 'perspective(2600px) rotateX(40deg) rotateZ(-13deg)';
  document.body.dataset.ready = '';
}
