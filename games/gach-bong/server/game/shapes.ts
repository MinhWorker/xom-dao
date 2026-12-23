/** The pieces' shapes: cells `[x, y]` as they are before any turn. */
export type Cell = readonly [x: number, y: number];

const DRAWN = {
  I2: ['##'],
  I3: ['###'],
  L3: ['#.', '##'],
  I4: ['####'],
  O4: ['##', '##'],
  T4: ['###', '.#.'],
  S4: ['.##', '##.'],
  Z4: ['##.', '.##'],
  L4: ['..#', '###'],
  J4: ['#..', '###'],
  I5: ['#####'],
  P5: ['##', '##', '#.'],
  Q5: ['##', '##', '.#'],
  U5: ['#.#', '###'],
  V5: ['#..', '#..', '###'],
  W5: ['#..', '##.', '.##'],
  T5: ['###', '.#.', '.#.'],
  X5: ['.#.', '###', '.#.'],
  L5: ['...#', '####'],
  J5: ['#...', '####'],
  Y5: ['.#..', '####'],
  S5: ['.##', '.#.', '##.'],
  Z5: ['##.', '.#.', '.##'],
} as const;

export type Shape = keyof typeof DRAWN;
export const SHAPE_IDS = Object.keys(DRAWN) as Shape[];

/** A quarter turn clockwise, moved back against the top left corner. */
function quarter(cells: readonly Cell[]): Cell[] {
  const tall = Math.max(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [tall - y, x]);
}

const TURNS = Object.fromEntries(
  SHAPE_IDS.map((id) => {
    const first = DRAWN[id].flatMap((row, y) =>
      [...row].flatMap((c, x): Cell[] => (c === '#' ? [[x, y]] : [])),
    );
    const turns = [first];
    for (let i = 1; i < 4; i++) turns.push(quarter(turns[i - 1] as Cell[]));
    return [id, turns];
  }),
) as Record<Shape, Cell[][]>;

/** The cells of a shape after `turn` quarter turns clockwise, from its box's top left corner. */
export function cellsOf(shape: Shape, turn: number): readonly Cell[] {
  return TURNS[shape][turn & 3] as Cell[];
}

/** The width and height of a shape's box after `turn` quarter turns. */
export function boxOf(shape: Shape, turn: number): [width: number, height: number] {
  const cells = cellsOf(shape, turn);
  return [Math.max(...cells.map(([x]) => x)) + 1, Math.max(...cells.map(([, y]) => y)) + 1];
}

const same = (a: readonly Cell[], b: readonly Cell[]) =>
  a.every(([x, y]) => b.some(([u, v]) => u === x && v === y));

/** The turns that give a shape different cells: one for a square, two for a bar. */
export function turnsOf(shape: Shape): number[] {
  return [0, 1, 2, 3].filter(
    (turn) => ![0, 1, 2, 3].some((t) => t < turn && same(cellsOf(shape, t), cellsOf(shape, turn))),
  );
}
