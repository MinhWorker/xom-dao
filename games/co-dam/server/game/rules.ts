/**
 * How pieces move in simplified 8 × 8 draughts: pure functions on a board, shared by the
 * referee, the computer and the client (which shows where a picked piece may go).
 *
 * Men move and capture forward only; capturing is optional, but a capture goes on while it can.
 * Kings fly along a diagonal and capture any lone enemy piece on it, landing on any empty square
 * beyond. A man crowned mid-capture stops there.
 */
import { type Move, ROWS, SIZE, type Side } from './model.js';

export const other = (side: Side): Side => (side === 'w' ? 'b' : 'w');
export const sideOf = (piece: string): Side => (piece.toLowerCase() === 'w' ? 'w' : 'b');
export const isKing = (piece: string) => piece === 'W' || piece === 'B';
export const rowOf = (sq: number) => Math.floor(sq / SIZE);
export const colOf = (sq: number) => sq % SIZE;
export const isDark = (sq: number) => (rowOf(sq) + colOf(sq)) % 2 === 1;

/** The row direction a side's men move in (Black starts at the bottom). */
export const forward = (side: Side) => (side === 'b' ? -1 : 1);
/** The row where a side's men are crowned. */
export const crownRow = (side: Side) => (side === 'b' ? 0 : SIZE - 1);

/** The opening position: each side's men on the dark squares of its first rows. */
export function startBoard(): string {
  let board = '';
  for (let sq = 0; sq < SIZE * SIZE; sq++) {
    const row = rowOf(sq);
    if (!isDark(sq)) board += '.';
    else if (row < ROWS) board += 'w';
    else if (row >= SIZE - ROWS) board += 'b';
    else board += '.';
  }
  return board;
}

export const START = startBoard();

const DIAGONALS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

const inside = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

/**
 * Every capture sequence of the piece on `from`, followed to its end. Taken pieces stay on the
 * board until the move ends: they block, and none is taken twice.
 */
function capturesFrom(cells: string[], from: number, out: Move[]) {
  const piece = cells[from] ?? '.';
  const side = sideOf(piece);
  const empty = (sq: number) => sq === from || cells[sq] === '.';
  const enemy = (sq: number, taken: number[]) =>
    cells[sq] !== '.' && sq !== from && sideOf(cells[sq] ?? '.') !== side && !taken.includes(sq);

  const follow = (at: number, king: boolean, path: number[], taken: number[]) => {
    const row = rowOf(at);
    const col = colOf(at);
    let more = false;
    for (const [dr, dc] of DIAGONALS) {
      if (!king && dr !== forward(side)) continue;
      let r = row + dr;
      let c = col + dc;
      while (king && inside(r, c) && empty(r * SIZE + c)) {
        r += dr;
        c += dc;
      }
      if (!inside(r, c)) continue;
      const over = r * SIZE + c;
      if (!enemy(over, taken)) continue;
      r += dr;
      c += dc;
      while (inside(r, c) && empty(r * SIZE + c)) {
        const land = r * SIZE + c;
        more = true;
        if (!king && r === crownRow(side))
          out.push({ path: [...path, land], captures: [...taken, over] });
        else follow(land, king, [...path, land], [...taken, over]);
        if (!king) break;
        r += dr;
        c += dc;
      }
    }
    if (!more && taken.length) out.push({ path, captures: taken });
  };
  follow(from, isKing(piece), [from], []);
}

/** The plain (non-capturing) moves of the piece on `from`. */
function stepsFrom(cells: string[], from: number, out: Move[]) {
  const piece = cells[from] ?? '.';
  const side = sideOf(piece);
  const king = isKing(piece);
  for (const [dr, dc] of DIAGONALS) {
    if (!king && dr !== forward(side)) continue;
    let r = rowOf(from) + dr;
    let c = colOf(from) + dc;
    while (inside(r, c)) {
      const to = r * SIZE + c;
      if (cells[to] !== '.') break;
      out.push({ path: [from, to], captures: [] });
      if (!king) break;
      r += dr;
      c += dc;
    }
  }
}

/** Every legal move of `side`, captures first: capturing is a choice, not a duty. */
export function legalMoves(board: string, side: Side): Move[] {
  const cells = [...board];
  const captures: Move[] = [];
  const steps: Move[] = [];
  for (let sq = 0; sq < cells.length; sq++) {
    if (cells[sq] === '.' || sideOf(cells[sq] ?? '.') !== side) continue;
    capturesFrom(cells, sq, captures);
    stepsFrom(cells, sq, steps);
  }
  const seen = new Set<string>();
  const unique = captures.filter((m) => {
    const key = m.path.join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...unique, ...steps];
}

/** The board after a move: the piece at the path's end, the taken pieces gone, a man crowned
 * if it ends on the far row. */
export function play(board: string, move: Move) {
  const cells = [...board];
  const from = move.path[0] ?? 0;
  const to = move.path[move.path.length - 1] ?? from;
  const piece = cells[from] ?? '.';
  const taken = move.captures.map((sq) => cells[sq] ?? '.');
  for (const sq of move.captures) cells[sq] = '.';
  cells[from] = '.';
  const crowned = !isKing(piece) && rowOf(to) === crownRow(sideOf(piece));
  cells[to] = crowned ? piece.toUpperCase() : piece;
  return { board: cells.join(''), taken, crowned };
}

/** Whether two moves are the same: the path decides, the captures follow from it. */
export const sameMove = (a: { path: number[] }, b: { path: number[] }) =>
  a.path.length === b.path.length && a.path.every((sq, i) => sq === b.path[i]);

/** A number for the board and the side to move: equal keys mean the same position. */
export function positionKey(board: string, turn: Side) {
  let h = turn === 'b' ? 0x811c9dc5 : 0x01000193;
  for (let i = 0; i < board.length; i++) h = Math.imul(h ^ board.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A board from rows of text (tests). */
export const boardOf = (...rows: string[]) => rows.join('');
