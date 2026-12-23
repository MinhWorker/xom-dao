/** Paints a level's floor: what is there before the first piece, and the whole of it when it is done. */
import type { Level, Spot } from '../server/game/level.js';
import { cellsOf, type Shape } from '../server/game/shapes.js';
import { mortar, obstacle, tile } from './art.js';
import { lookOf } from './houses.js';

type Ctx = CanvasRenderingContext2D;

/** The bed of mortar with what stands on it and the tiles that were there, `s` device px a cell. */
export function paintBed(g: Ctx, x: number, y: number, s: number, level: Level, house: number) {
  const w = level.width * s;
  const h = level.height * s;
  const rim = Math.max(2, s * 0.07);
  g.fillStyle = '#2b2620';
  g.fillRect(x - rim, y - rim, w + rim * 2, h + rim * 2);
  g.fillStyle = 'rgb(255 240 214 / 0.16)';
  g.fillRect(x - rim, y + h + rim * 0.4, w + rim * 2, rim * 0.6);
  level.board.forEach((cell, i) => {
    const cx = x + (i % level.width) * s;
    const cy = y + Math.floor(i / level.width) * s;
    if (cell === 'hole') return;
    mortar(g, cx, cy, s, i);
    if (cell === null) return;
    g.drawImage(tile(...lookOf(house, cell), s), cx, cy, s, s);
  });
  // The strings the layer goes by.
  g.fillStyle = 'rgb(30 22 16 / 0.62)';
  const line = Math.max(1, s * 0.022);
  for (let i = 0; i <= level.width; i++) g.fillRect(x + i * s - line / 2, y, line, h);
  for (let i = 0; i <= level.height; i++) g.fillRect(x, y + i * s - line / 2, w, line);
  level.board.forEach((cell, i) => {
    if (cell === 'hole')
      obstacle(
        g,
        x + (i % level.width) * s,
        y + Math.floor(i / level.width) * s,
        s,
        i + house * 50,
      );
  });
  const shade = g.createLinearGradient(0, y, 0, y + s * 0.16);
  shade.addColorStop(0, 'rgb(0 0 0 / 0.42)');
  shade.addColorStop(1, 'rgb(0 0 0 / 0)');
  g.fillStyle = shade;
  g.fillRect(x, y, w, s * 0.16);
}

/** The cells no piece and nothing else is on. */
export function emptyCells(level: Level, spots: readonly (Spot | null)[]): number[] {
  const taken = new Set<number>();
  level.pieces.forEach(({ shape }, i) => {
    const spot = spots[i];
    if (!spot) return;
    for (const [u, v] of cellsOf(shape, spot[2]))
      taken.add((spot[1] + v) * level.width + spot[0] + u);
  });
  return level.board.flatMap((cell, i) => (cell === null && !taken.has(i) ? [i] : []));
}

/** The finished floor, for the list of levels. */
export function paintDone(g: Ctx, x: number, y: number, s: number, level: Level, house: number) {
  paintBed(g, x, y, s, level, house);
  for (const { shape, colour, home } of level.pieces)
    for (const [u, v] of cellsOf(shape, home[2]))
      g.drawImage(
        tile(...lookOf(house, colour), s),
        x + (home[0] + u) * s,
        y + (home[1] + v) * s,
        s,
        s,
      );
  for (const i of emptyCells(
    level,
    level.pieces.map((p) => p.home),
  ))
    g.drawImage(
      tile('tron', null, s),
      x + (i % level.width) * s,
      y + Math.floor(i / level.width) * s,
      s,
      s,
    );
}

/** The outline of a shape before any turn, around the middle of its box, `s` a cell. */
export function outline(shape: Shape, s: number, grow = 0): Path2D {
  const cells = cellsOf(shape, 0);
  const w = Math.max(...cells.map(([x]) => x)) + 1;
  const h = Math.max(...cells.map(([, y]) => y)) + 1;
  const path = new Path2D();
  for (const [x, y] of cells)
    path.rect((x - w / 2) * s - grow, (y - h / 2) * s - grow, s + grow * 2, s + grow * 2);
  return path;
}
