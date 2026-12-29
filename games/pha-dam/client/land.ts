/** The ground of a level, painted once: soil, grass, water and shelves. */
import { EDGE, type Level, SHELF, WATER } from '../server/game/levels.js';
import { chance, DYE, line, type Pen, print, sheet, texture } from './ink.js';
import { type Place, scales } from './places.js';

/** The part of the world the picture of the land covers. */
export const PLOT = { left: EDGE.left, right: EDGE.right, low: -5, high: 7 };

export function paintLand(level: Level, place: Place, scale: number): HTMLCanvasElement {
  const [canvas, pen] = sheet((PLOT.right - PLOT.left) * scale, (PLOT.high - PLOT.low) * scale);
  pen.scale(scale, scale);
  pen.translate(-PLOT.left, PLOT.high);
  if (level.land.length > 1) water(pen, place);
  for (const shelf of level.shelves) poles(pen, shelf, level);
  for (const tops of level.land) soil(pen, tops, place);
  for (const shelf of level.shelves) boards(pen, shelf);
  texture(pen, Math.max(0.6, scale / 60));
  return canvas;
}

function water(pen: Pen, place: Place) {
  pen.fillStyle = place.water;
  pen.fillRect(PLOT.left, -WATER, PLOT.right - PLOT.left, 10);
  pen.save();
  pen.beginPath();
  pen.rect(PLOT.left, -WATER, PLOT.right - PLOT.left, 10);
  pen.clip();
  scales(pen, 6, 25, -WATER + 0.55, 6, 1.1, 'rgb(36 28 23 / 0.5)');
  pen.restore();
  line(pen, `M${PLOT.left} ${-WATER} H${PLOT.right}`, 0.08);
}

function soil(pen: Pen, tops: Level['land'][number], place: Place) {
  const first = tops[0] as [number, number];
  const last = tops[tops.length - 1] as [number, number];
  const path = new Path2D();
  path.moveTo(first[0], 9);
  for (const [x, y] of tops) path.lineTo(x, -y);
  path.lineTo(last[0], 9);
  path.closePath();
  pen.fillStyle = place.soil;
  pen.fill(path);
  pen.save();
  pen.clip(path);
  // Cuts of the knife that follow the ground.
  const rest = chance(Math.round(first[0] * 10) + tops.length);
  for (let deep = 0.75; deep < 6; deep += 0.52) {
    pen.setLineDash([0.9 + rest() * 1.6, 0.3 + rest() * 0.6, 0.3 + rest() * 0.6, 0.35]);
    pen.lineDashOffset = rest() * 4;
    const cut = new Path2D();
    for (const [i, [x, y]] of tops.entries()) {
      if (i) cut.lineTo(x, -y + deep);
      else cut.moveTo(x, -y + deep);
    }
    line(pen, cut, 0.075, place.ridge);
  }
  pen.setLineDash([]);
  pen.restore();
  const rim = new Path2D();
  for (const [i, [x, y]] of tops.entries()) {
    if (i) rim.lineTo(x, -y);
    else rim.moveTo(x, -y);
  }
  // The turf: a band whose lower edge hangs in blades.
  for (let i = 0; i + 1 < tops.length; i++) {
    const [x0, y0] = tops[i] as [number, number];
    const [x1, y1] = tops[i + 1] as [number, number];
    if (x1 <= x0) continue;
    const turf = new Path2D();
    turf.moveTo(x0, -y0);
    turf.lineTo(x1, -y1);
    turf.lineTo(x1, -y1 + 0.24);
    const n = Math.max(1, Math.round((x1 - x0) / 0.42));
    for (let k = n; k > 0; k--) {
      const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, -y0 - (y1 - y0) * t];
      const [ax, ay] = at((k - 0.5) / n);
      const [bx, by] = at((k - 1) / n);
      turf.lineTo(ax, ay + 0.36 + (k % 3) * 0.07);
      turf.lineTo(bx, by + 0.2);
    }
    turf.closePath();
    print(pen, turf, place.grass, 0.05);
  }
  line(pen, rim, 0.1);
  for (const [x, y] of [first, last])
    if (x > EDGE.left && x < EDGE.right) line(pen, `M${x} ${-y} V9`, 0.09);
}

function poles(pen: Pen, { x, y, w }: Level['shelves'][number], level: Level) {
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 - 0.35);
    // Down to the ground, or into the water.
    let foot = -WATER + 1;
    for (const tops of level.land)
      for (let i = 0; i + 1 < tops.length; i++) {
        const [x0, y0] = tops[i] as [number, number];
        const [x1, y1] = tops[i + 1] as [number, number];
        if (px >= x0 && px <= x1 && x1 > x0)
          foot = Math.min(foot, -(y0 + ((px - x0) / (x1 - x0)) * (y1 - y0)));
      }
    line(pen, `M${px} ${-y} V${foot + 0.1}`, 0.26);
    line(pen, `M${px} ${-y} V${foot + 0.1}`, 0.14, DYE.brown);
    line(pen, `M${px} ${-y + 0.95} L${px - side * 0.75} ${-y + 0.15}`, 0.2);
    line(pen, `M${px} ${-y + 0.95} L${px - side * 0.75} ${-y + 0.15}`, 0.1, DYE.brown);
  }
}

function boards(pen: Pen, { x, y, w }: Level['shelves'][number]) {
  const top = new Path2D(`M${x - w / 2} ${-y} H${x + w / 2} V${-y + SHELF} H${x - w / 2} Z`);
  print(pen, top, '#c98d52', 0.08);
  line(pen, `M${x - w / 2 + 0.1} ${-y + 0.13} H${x + w / 2 - 0.1}`, 0.035);
  for (let bx = x - w / 2 + 0.5; bx < x + w / 2 - 0.1; bx += 0.62)
    line(pen, `M${bx} ${-y + 0.04} V${-y + SHELF - 0.04}`, 0.045);
}
