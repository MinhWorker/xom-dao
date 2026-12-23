/** `?splash`: a floor half laid, which the Hub's art is made from (`scripts/splash.mjs`). */
import type { Colour } from '../server/game/level.js';
import { boxOf, cellsOf, type Shape } from '../server/game/shapes.js';
import { DYES, mortar, obstacle, screed, sheet, tile } from './art.js';
import { outline } from './floor.js';
import { lookOf } from './houses.js';

const HOUSE = 5;
/** `.` mortar, `a` `b` `c` tiles that lie, `o` plain ones, `#` something in the way. */
const FLOOR = [
  'aaaobbbbo',
  'acabbo#bb',
  'cccbaaacc',
  'ocobba..c',
  'aabbb#...',
  'aaob.....',
  '#acc.....',
  'aacc.....',
];
const COLUMNS = [6, 5, 4, 3, 6, 2, 5, 4, 3];
const ROWS = [4, 6, 3, 5, 2, 4, 3, 5];

export async function stage(view: HTMLCanvasElement) {
  document.body.classList.add('splash');
  view.style.display = 'none';
  const s = 230;
  const pad = 700;
  const w = 9 * s + pad * 2;
  const h = FLOOR.length * s + pad * 2;
  const [ground, g] = sheet(w, h);
  screed(g, w, h, 2);
  g.fillStyle = '#25201b';
  g.fillRect(pad - 16, pad - 16, 9 * s + 32, FLOOR.length * s + 32);
  FLOOR.forEach((row, y) => {
    [...row].forEach((c, x) => {
      const at = [pad + x * s, pad + y * s] as const;
      if (c === '.') mortar(g, ...at, s, y * 9 + x);
      else if (c === '#') obstacle(g, ...at, s, y * 9 + x + 4);
      else if (c === 'o') g.drawImage(tile('tron', null, s), ...at, s, s);
      else g.drawImage(tile(...lookOf(HOUSE, 'abc'.indexOf(c) as Colour), s), ...at, s, s);
    });
  });
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 130px Grandstander';
  g.fillStyle = DYES.son.chalk;
  COLUMNS.forEach((n, x) => {
    g.fillText(String(n), pad + (x + 0.5) * s, pad - 105);
  });
  ROWS.forEach((n, y) => {
    g.fillText(String(n), pad + 9 * s + 110, pad + (y + 0.5) * s);
  });

  const world = document.createElement('div');
  Object.assign(world.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: `${w}px`,
    height: `${h}px`,
    transformStyle: 'preserve-3d',
    transformOrigin: '50% 50%',
    transform: `translate(${1690 - w / 2}px, ${560 - h / 2}px) rotateX(46deg) rotateZ(-24deg) scale(0.93)`,
  });
  Object.assign(document.body.style, { perspective: '2700px', perspectiveOrigin: '62% 30%' });
  const lay = (canvas: HTMLCanvasElement, x: number, y: number, z: number, turn = 0) => {
    Object.assign(canvas.style, {
      position: 'absolute',
      left: `${x - canvas.width / 2}px`,
      top: `${y - canvas.height / 2}px`,
      transform: `translateZ(${z}px) rotate(${turn}deg)`,
    });
    world.append(canvas);
  };
  lay(ground, w / 2, h / 2, 0);

  /** A piece in the air, with its thickness and its shadow on the floor. */
  const piece = (shape: Shape, colour: Colour, cx: number, cy: number, z: number, turn: number) => {
    const [bw, bh] = boxOf(shape, 0);
    const size = (Math.max(bw, bh) + 1) * s;
    const [pattern, dye] = lookOf(HOUSE, colour);
    const make = (paint: (g: CanvasRenderingContext2D) => void) => {
      const [canvas, pg] = sheet(size, size);
      pg.translate(size / 2, size / 2);
      paint(pg);
      return canvas;
    };
    const x = pad + cx * s;
    const y = pad + cy * s;
    const shadow = make((pg) => pg.fill(outline(shape, s)));
    shadow.style.filter = `blur(${10 + z * 0.06}px)`;
    shadow.style.opacity = '0.6';
    lay(shadow, x + z * 0.25, y + z * 0.3, 1, turn);
    for (let k = 0; k < 28; k += 2)
      lay(
        make((pg) => {
          pg.fillStyle = DYES[dye].side;
          pg.fill(outline(shape, s));
        }),
        x,
        y,
        z + k,
        turn,
      );
    lay(
      make((pg) => {
        for (const [u, v] of cellsOf(shape, 0))
          pg.drawImage(tile(pattern, dye, s), (u - bw / 2) * s, (v - bh / 2) * s, s, s);
      }),
      x,
      y,
      z + 28,
      turn,
    );
  };
  piece('T4', 1, 6.4, 5.6, 210, 12);
  piece('L3', 0, 10.9, 3.4, 4, 24);
  piece('S4', 2, 2.4, 10, 4, -16);
  document.body.append(world);
  const dusk = document.createElement('div');
  Object.assign(dusk.style, {
    position: 'fixed',
    inset: '0',
    background:
      'linear-gradient(90deg, rgb(20 15 11 / 0.95) 0%, rgb(20 15 11 / 0.82) 26%, rgb(20 15 11 / 0) 58%), radial-gradient(circle at 70% 45%, transparent 45%, rgb(20 15 11 / 0.55))',
  });
  document.body.append(dusk);
  document.body.setAttribute('data-ready', '');
}
