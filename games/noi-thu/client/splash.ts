/** `?splash`: a stretch of river in full trade, which the Hub's art is made from (`scripts/splash.mjs`). */
import type { Point } from '../server/game/model.js';
import { lookOf } from './looks.js';
import { palm, trader, water } from './river.js';
import { type Ctx, makeSprites, SEAT } from './sprites.js';

const CELL = 236;
const TURN = -0.13;
/** By row: an animal's number, `~` weeds, `^` a hat, `.` water. The left of the picture stays empty. */
const BOATS = [
  '.. .. .. 21 13 ~ 3 0',
  '.. .. 7 ^ 6 .. 1 16',
  '.. .. .. .. .. .. 23 ~',
  '.. .. 17 6 .. 2 4 9',
  '.. .. .. 12 20 19 ^ 22',
  '.. .. 10 ~ 5 15 8 14',
].map((row) => row.split(' '));
/** The rope that joins the two frogs. */
const ROPE: Point[] = [
  [4, 1],
  [5, 1],
  [5, 2],
  [3, 2],
  [3, 3],
];
const MARKET = 1;

export async function stage(view: HTMLCanvasElement) {
  document.body.classList.add('splash');
  const [w, h] = [innerWidth, innerHeight];
  view.width = w;
  view.height = h;
  const g = view.getContext('2d') as Ctx;
  const look = lookOf(MARKET);
  water(g, w, h, look, 150, 5);
  const put = (x: number, y: number, turn: number, paint: () => void) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    paint();
    g.restore();
  };
  put(560, 880, -0.5, () => trader(g, 720, look, 2));
  put(420, 240, 0.28, () => trader(g, 560, look, 8));

  const sprites = makeSprites(CELL, look);
  g.save();
  g.translate(1700, 560);
  g.rotate(TURN);
  const at = ([x, y]: Point) => ({ x: (x - 4.1) * CELL, y: (y - 2.5) * CELL });
  const draw = (image: HTMLCanvasElement, x: number, y: number, s = 1) => {
    const side = image.width * s;
    g.drawImage(image, x - side / 2, y - side / 2, side, side);
  };
  const ends = [ROPE[0], ROPE.at(-1)].map(String);
  const boats = (picked: boolean) => {
    BOATS.forEach((row, v) => {
      row.forEach((what, u) => {
        if (what === '..' || ends.includes(`${u},${v}`) !== picked) return;
        const { x, y } = at([u, v]);
        if (what === '~') {
          draw(sprites.weeds[(u + v) % 4] as HTMLCanvasElement, x, y);
          return;
        }
        const lift = picked ? 1.12 : 1;
        draw(picked ? sprites.lit : sprites.boat, x, y, lift);
        if (what === '^') draw(sprites.hat, x, y);
        else
          draw(
            sprites.animal(Number(what), picked),
            x,
            y + (SEAT - (picked ? 0.1 : 0)) * CELL,
            lift,
          );
        if (what === '1') draw(sprites.sun, x + CELL * 0.31, y - CELL * 0.32, 1.1);
        if (what === '20') draw(sprites.horn, x + CELL * 0.2, y - CELL * 0.33, 0.95);
      });
    });
  };
  boats(false);
  const path = new Path2D();
  ROPE.forEach((point, i) => {
    const { x, y } = at(point);
    const next = ROPE[i + 1];
    if (!i) path.moveTo(x, y);
    else if (next) path.arcTo(x, y, at(next).x, at(next).y, CELL * 0.24);
    else path.lineTo(x, y);
  });
  g.lineCap = 'round';
  for (const [tint, wide] of [
    ['#2b1712', 0.21],
    ['#ffd86b', 0.135],
  ] as const) {
    g.strokeStyle = tint;
    g.lineWidth = CELL * wide;
    g.stroke(path);
  }
  g.lineCap = 'butt';
  g.setLineDash([CELL * 0.05, CELL * 0.09]);
  g.strokeStyle = '#c4832a';
  g.stroke(path);
  g.setLineDash([]);
  boats(true);
  g.restore();

  for (const [x, y, a] of [
    [w, h, -2.35],
    [w, 0, 2.35],
    [0, h, -0.8],
  ] as const)
    for (let i = 0; i < 5; i++)
      put(x, y, a + (i - 2) * 0.4, () => palm(g, 270 + ((i * 37) % 80), i + x, i % 3));
  const dusk = g.createLinearGradient(0, 0, w, 0);
  dusk.addColorStop(0, 'rgb(5 28 36 / 0.94)');
  dusk.addColorStop(0.26, 'rgb(5 28 36 / 0.78)');
  dusk.addColorStop(0.52, 'rgb(5 28 36 / 0)');
  g.fillStyle = dusk;
  g.fillRect(0, 0, w, h);
  document.body.setAttribute('data-ready', '');
}
