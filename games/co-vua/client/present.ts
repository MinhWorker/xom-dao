/** What the board shows about a position besides its pieces: who gives check, and what each side has
 * taken. Pure. */

import type { State } from '../server/game/model.js';

type Played = Pick<State, 'players' | 'sans'>;

/** Whether `next` is the same Match as `shown`, at the same move or later. */
export const continues = (shown: Played, next: Played) =>
  shown.players.every((id, i) => id === next.players[i]) &&
  shown.sans.every((san, i) => san === next.sans[i]);

const START: Record<string, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const ORDER = 'qrbnp';

const isWhite = (piece: string) => piece !== piece.toLowerCase();

/** The pieces missing from `white`'s or Black's side, best first; a promoted pawn is not missing. */
export function lost(board: string, white: boolean): string[] {
  const now: Record<string, number> = { q: 0, r: 0, b: 0, n: 0, p: 0 };
  for (const ch of board) {
    const kind = ch.toLowerCase();
    if (ch !== '.' && kind in now && isWhite(ch) === white) now[kind] = (now[kind] ?? 0) + 1;
  }
  let promoted = 0;
  for (const kind of 'qrbn') promoted += Math.max(0, (now[kind] ?? 0) - (START[kind] ?? 0));
  const out: string[] = [];
  for (const kind of ORDER) {
    let missing = Math.max(0, (START[kind] ?? 0) - (now[kind] ?? 0));
    if (kind === 'p') missing = Math.max(0, missing - promoted);
    for (let k = 0; k < missing; k++) out.push(white ? kind.toUpperCase() : kind);
  }
  return out;
}

const LINES: Record<string, [number, number][]> = {
  r: [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  b: [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ],
};
const JUMPS: [number, number][] = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
];

/** The squares of the pieces that attack the king on `king`. */
export function checkers(board: string, king: number): number[] {
  const own = board[king];
  if (!own || own === '.') return [];
  const foe = (ch: string | undefined, kinds: string) =>
    !!ch && ch !== '.' && isWhite(ch) !== isWhite(own) && kinds.includes(ch.toLowerCase());
  const at = (col: number, row: number) =>
    col < 0 || row < 0 || col > 7 || row > 7 ? undefined : board[row * 8 + col];
  const [col, row] = [king & 7, king >> 3];
  const out: number[] = [];
  for (const [kind, steps] of Object.entries(LINES))
    for (const [dx, dy] of steps)
      for (let k = 1; k < 8; k++) {
        const ch = at(col + dx * k, row + dy * k);
        if (ch === '.') continue;
        if (foe(ch, `q${kind}`)) out.push((row + dy * k) * 8 + col + dx * k);
        break;
      }
  for (const [dx, dy] of JUMPS)
    if (foe(at(col + dx, row + dy), 'n')) out.push((row + dy) * 8 + col + dx);
  const ahead = isWhite(own) ? -1 : 1;
  for (const dx of [-1, 1])
    if (foe(at(col + dx, row + ahead), 'p')) out.push((row + ahead) * 8 + col + dx);
  return out;
}
