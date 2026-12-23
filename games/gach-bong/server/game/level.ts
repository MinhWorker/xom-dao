/** What a level is, read from its short form in `levels.ts`. */
import { cellsOf, type Shape } from './shapes.js';

/** The kinds of tile, by their number. */
export const COLOURS = ['vang', 'xanh', 'do'] as const;
export type Colour = 0 | 1 | 2;

/** Where a piece is: its box's top left cell and its quarter turns clockwise. */
export type Spot = [x: number, y: number, turn: number];

export interface Piece {
  shape: Shape;
  colour: Colour;
  /** Its turn as it lies in the tray at first. */
  lies: number;
  /** Where it goes in the level's one solution. */
  home: Spot;
}

/** The number at a line's end: how many of its cells are this colour; `null` when it is smudged. */
export type Need = number | null;

export interface Level {
  width: number;
  height: number;
  /** By cell, row after row: `null` is free, `'hole'` takes nothing, a colour is a tile already laid. */
  board: (null | 'hole' | Colour)[];
  pieces: Piece[];
  /** How many colours it has. */
  colours: number;
  /** By colour, then by column. */
  columns: Need[][];
  /** By colour, then by row. */
  rows: Need[][];
}

/**
 * A level's short form: the rows (`.` free, `#` a hole, `a` `b` `c` laid colours), each piece as
 * `shape colour lies x y turn`, and the smudged numbers as `c0a` (column 0, colour a) or `r2b`.
 */
export interface Written {
  board: string[];
  pieces: string[];
  smudged?: string[];
}

export function readLevel({ board, pieces, smudged = [] }: Written): Level {
  const height = board.length;
  const width = board[0]?.length ?? 0;
  const level: Level = {
    width,
    height,
    board: [...board.join('')].map((c) =>
      c === '.' ? null : c === '#' ? 'hole' : ('abc'.indexOf(c) as Colour),
    ),
    pieces: pieces.map((text) => {
      const [shape, colour, lies, x, y, turn] = text.split(' ');
      return {
        shape: shape as Shape,
        colour: 'abc'.indexOf(colour as string) as Colour,
        lies: Number(lies),
        home: [Number(x), Number(y), Number(turn)],
      };
    }),
    colours: 0,
    columns: [],
    rows: [],
  };
  level.colours =
    Math.max(
      ...level.pieces.map((p) => p.colour),
      ...level.board.map((c) => (typeof c === 'number' ? c : 0)),
    ) + 1;
  const { columns, rows } = count(
    level,
    level.pieces.map((p) => p.home),
  );
  level.columns = columns.map((line, c) =>
    line.map((n, x) => (smudged.includes(`c${x}${'abc'[c]}`) ? null : n)),
  );
  level.rows = rows.map((line, c) =>
    line.map((n, y) => (smudged.includes(`r${y}${'abc'[c]}`) ? null : n)),
  );
  return level;
}

/** How many cells of each colour every line has, by colour, with the pieces at `spots`. */
export function count(
  level: Pick<Level, 'width' | 'height' | 'board' | 'pieces' | 'colours'>,
  spots: readonly (Spot | null)[],
): { columns: number[][]; rows: number[][] } {
  const { width, height } = level;
  const lines = (n: number) =>
    Array.from({ length: level.colours }, () => new Array<number>(n).fill(0));
  const columns = lines(width);
  const rows = lines(height);
  const add = (x: number, y: number, colour: Colour) => {
    (columns[colour] as number[])[x] = (columns[colour]?.[x] ?? 0) + 1;
    (rows[colour] as number[])[y] = (rows[colour]?.[y] ?? 0) + 1;
  };
  level.board.forEach((cell, i) => {
    if (typeof cell === 'number') add(i % width, Math.floor(i / width), cell);
  });
  level.pieces.forEach(({ shape, colour }, i) => {
    const spot = spots[i];
    if (!spot) return;
    for (const [x, y] of cellsOf(shape, spot[2])) add(spot[0] + x, spot[1] + y, colour);
  });
  return { columns, rows };
}

/** Whether a piece may go on a spot: on the board, on free cells only, clear of the others. */
export function fits(
  level: Level,
  spots: readonly (Spot | null)[],
  piece: number,
  [x, y, turn]: Spot,
): boolean {
  const it = level.pieces[piece];
  if (!it) return false;
  const taken = new Set<number>();
  spots.forEach((spot, i) => {
    const other = level.pieces[i];
    if (!spot || !other || i === piece) return;
    for (const [u, v] of cellsOf(other.shape, spot[2]))
      taken.add((spot[1] + v) * level.width + spot[0] + u);
  });
  return cellsOf(it.shape, turn).every(([u, v]) => {
    const cx = x + u;
    const cy = y + v;
    if (cx < 0 || cy < 0 || cx >= level.width || cy >= level.height) return false;
    const at = cy * level.width + cx;
    return level.board[at] === null && !taken.has(at);
  });
}

/** Every piece is on the board and every number that can be read is right. */
export function solved(level: Level, spots: readonly (Spot | null)[]): boolean {
  if (level.pieces.some((_, i) => !spots[i])) return false;
  const { columns, rows } = count(level, spots);
  const right = (needs: Need[][], has: number[][]) =>
    needs.every((line, c) => line.every((need, i) => need === null || need === has[c]?.[i]));
  return right(level.columns, columns) && right(level.rows, rows);
}
