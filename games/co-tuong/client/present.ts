/** What the board shows about a position besides its pieces: who gives check, what each side has taken,
 * and a soldier's crossing. Pure. */

const START: Record<string, number> = { r: 2, c: 2, n: 2, b: 2, a: 2, p: 5 };
const ORDER = 'rcnbap';

export const isRed = (piece: string) => piece !== piece.toLowerCase();

/** The pieces missing from Red's or Black's side, best first. */
export function lost(board: string, red: boolean): string[] {
  const out: string[] = [];
  for (const kind of ORDER) {
    const piece = red ? kind.toUpperCase() : kind;
    const missing = (START[kind] ?? 0) - (board.split(piece).length - 1);
    for (let k = 0; k < missing; k++) out.push(piece);
  }
  return out;
}

/** The points of the pieces that attack the general on `king`. */
export function checkers(board: string, king: number): number[] {
  const own = board[king];
  if (!own || own === '.') return [];
  const at = (col: number, row: number) =>
    col < 0 || row < 0 || col > 8 || row > 9 ? undefined : board[row * 9 + col];
  const foe = (ch: string | undefined, kinds: string) =>
    !!ch && ch !== '.' && isRed(ch) !== isRed(own) && kinds.includes(ch.toLowerCase());
  const [col, row] = [king % 9, Math.floor(king / 9)];
  const out: number[] = [];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    let screens = 0;
    for (let k = 1; k < 10; k++) {
      const ch = at(col + dx * k, row + dy * k);
      if (ch === undefined) break;
      if (ch === '.') continue;
      if (foe(ch, screens ? 'c' : 'r')) out.push((row + dy * k) * 9 + col + dx * k);
      if (++screens > 1) break;
    }
  }
  // A horse is hobbled by a piece beside it, on the side it sets out from.
  for (const dx of [-2, -1, 1, 2])
    for (const dy of [-2, -1, 1, 2]) {
      if (Math.abs(dx) === Math.abs(dy)) continue;
      const [x, y] = [col + dx, row + dy];
      if (!foe(at(x, y), 'n')) continue;
      const leg = Math.abs(dx) === 2 ? at(x - dx / 2, y) : at(x, y - dy / 2);
      if (leg === '.') out.push(y * 9 + x);
    }
  // Soldiers come from ahead, or from beside him once across the river.
  const ahead = isRed(own) ? -1 : 1;
  for (const [dx, dy] of [
    [0, ahead],
    [-1, 0],
    [1, 0],
  ] as const)
    if (foe(at(col + dx, row + dy), 'p')) out.push((row + dy) * 9 + col + dx);
  return out;
}

/** Whether a move takes a soldier over the river, where it may turn sideways. */
export const crosses = (piece: string, from: number, to: number) =>
  piece.toLowerCase() === 'p' && from < 45 !== to < 45;
