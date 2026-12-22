/** The pictures painted in code: the garden's mown lawn and the grounds round it. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import { SPAWNS } from '../server/game/arena.js';
import { COLS, ROWS } from '../server/game/model.js';

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function painting(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, c: canvas.getContext('2d') as CanvasRenderingContext2D };
}

const texture = (canvas: HTMLCanvasElement) => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

type Box = readonly [number, number, number, number];

/** Fills a rectangle's soft shadow only, spread by `blur`: works where canvas filters do not. */
function shade(c: CanvasRenderingContext2D, [x, y, w, h]: Box, color: string, blur: number) {
  const away = 10_000;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetX = away;
  c.fillStyle = '#000';
  c.fillRect(x - away, y, w, h);
  c.restore();
}

/** Blades of grass, a stroke each, gathered by colour so there are few paths to draw. */
function blades(
  c: CanvasRenderingContext2D,
  r: () => number,
  [x, y, w, h]: Box,
  count: number,
  long: number,
  colors: readonly string[],
) {
  c.lineCap = 'round';
  for (const color of colors) {
    c.strokeStyle = color;
    c.lineWidth = long * 0.2;
    c.beginPath();
    for (let i = 0; i < count / colors.length; i++) {
      const [px, py] = [x + r() * w, y + r() * h];
      c.moveTo(px, py);
      c.lineTo(px + (r() - 0.5) * long * 0.8, py - long * (0.5 + r() * 0.6));
    }
    c.stroke();
  }
}

function daisy(c: CanvasRenderingContext2D, x: number, y: number, size: number, petal: string) {
  c.fillStyle = 'rgb(30 70 20 / 0.28)';
  c.beginPath();
  c.arc(x + size * 0.3, y + size * 0.4, size * 1.3, 0, 7);
  c.fill();
  c.fillStyle = petal;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    c.beginPath();
    c.arc(x + Math.cos(a) * size * 0.75, y + Math.sin(a) * size * 0.75, size * 0.48, 0, 7);
    c.fill();
  }
  c.fillStyle = '#ffce3a';
  c.beginPath();
  c.arc(x, y, size * 0.48, 0, 7);
  c.fill();
}

/** The lawn: mown in squares, with clover and daisies, shaded round the pillars, a stone where each seat starts. */
export function lawnTexture(size = 112) {
  const { canvas, c } = painting(COLS * size, ROWS * size);
  const r = lcg(17);
  const [w, h] = [canvas.width, canvas.height];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const light = (x + y) % 2 === 0;
      const [px, py] = [x * size, y * size];
      c.fillStyle = light ? '#a5d668' : '#8fc956';
      c.fillRect(px, py, size, size);
      // The mower went across the light squares and down the dark ones.
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? 'rgb(255 255 255 / 0.05)' : 'rgb(30 90 20 / 0.045)';
        const at = (i * size) / 4;
        if (light) c.fillRect(px, py + at, size, size / 4);
        else c.fillRect(px + at, py, size / 4, size);
      }
      blades(c, r, [px, py, size, size], 34, 9, [
        light ? 'rgb(200 238 140 / 0.6)' : 'rgb(178 224 116 / 0.55)',
        light ? 'rgb(120 178 66 / 0.5)' : 'rgb(98 160 54 / 0.55)',
      ]);
    }
  }
  for (let i = 0; i < 46; i++) {
    const [x, y] = [r() * w, r() * h];
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const [px, py] = [x + (r() - 0.5) * 34, y + (r() - 0.5) * 26];
      c.fillStyle = k % 2 ? 'rgb(92 158 60 / 0.75)' : 'rgb(112 178 72 / 0.8)';
      for (let leaf = 0; leaf < 3; leaf++) {
        const a = leaf * 2.09 + k;
        c.beginPath();
        c.arc(px + Math.cos(a) * 3.4, py + Math.sin(a) * 3.4, 3.4, 0, 7);
        c.fill();
      }
    }
  }
  for (let i = 0; i < 30; i++)
    daisy(c, r() * w, r() * h, 4 + r() * 2.4, i % 4 ? '#ffffff' : '#ffd9ea');

  for (const s of SPAWNS) {
    const [x, y] = [(s.x + 0.5) * size, (s.y + 0.5) * size];
    c.fillStyle = 'rgb(48 92 30 / 0.45)';
    c.beginPath();
    c.ellipse(x + 2, y + 5, size * 0.42, size * 0.4, 0, 0, 7);
    c.fill();
    c.fillStyle = '#cfcdbb';
    c.beginPath();
    c.ellipse(x, y, size * 0.39, size * 0.37, 0, 0, 7);
    c.fill();
    c.fillStyle = '#dddbca';
    c.beginPath();
    c.ellipse(x - 2, y - 3, size * 0.34, size * 0.32, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgb(140 138 120 / 0.55)';
    c.lineWidth = 3;
    for (const k of [0.12, 0.22]) {
      c.beginPath();
      c.ellipse(x - 1, y - 2, size * k, size * k * 0.95, 0, 0, 7);
      c.stroke();
    }
  }

  const dusk = 'rgb(28 70 26 / 0.62)';
  for (let y = 1; y < ROWS; y += 2)
    for (let x = 1; x < COLS; x += 2) shade(c, [x * size, y * size, size, size], dusk, size * 0.26);
  for (const edge of [
    [-size, -size, size, h + size * 2],
    [w, -size, size, h + size * 2],
    [-size, -size, w + size * 2, size],
    [-size, h, w + size * 2, size],
  ] as const)
    shade(c, edge, dusk, size * 0.4);

  c.globalCompositeOperation = 'soft-light';
  const sun = c.createLinearGradient(0, 0, w, h);
  sun.addColorStop(0, 'rgb(255 238 160 / 0.7)');
  sun.addColorStop(0.5, 'rgb(255 238 160 / 0)');
  sun.addColorStop(1, 'rgb(30 80 90 / 0.4)');
  c.fillStyle = sun;
  c.fillRect(0, 0, w, h);
  return texture(canvas);
}

/** Cells the grounds' picture covers, across and down. */
export const GROUND = { w: 48, d: 36 };
/** The colour the grounds end in, and the sky's behind them. */
export const FAR = '#5f9e42';

/** The grounds: longer grass, a sandy path round the wall with stepping stones leading off. */
export function groundTexture() {
  const px = 32;
  const { canvas, c } = painting(GROUND.w * px, GROUND.d * px);
  const r = lcg(29);
  const [w, h] = [canvas.width, canvas.height];
  const [cx, cy] = [w / 2, h / 2];
  c.fillStyle = FAR;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const [x, y, size] = [r() * w, r() * h, 24 + r() * 80];
    const blot = c.createRadialGradient(x, y, 0, x, y, size);
    const tone = r() < 0.55 ? '134 190 84' : '68 128 52';
    blot.addColorStop(0, `rgb(${tone} / 0.42)`);
    blot.addColorStop(1, `rgb(${tone} / 0)`);
    c.fillStyle = blot;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  blades(c, r, [0, 0, w, h], 5200, 8, [
    'rgb(160 212 104 / 0.5)',
    'rgb(62 118 46 / 0.45)',
    'rgb(120 178 74 / 0.6)',
  ]);
  const [hw, hh] = [(COLS / 2 + 0.62) * px, (ROWS / 2 + 0.62) * px];
  const wall: Box = [cx - hw, cy - hh, hw * 2, hh * 2];
  shade(c, wall, 'rgb(222 200 146 / 0.98)', px * 1.1);
  shade(
    c,
    [cx - hw - 10, cy - hh - 10, hw * 2 + 20, hh * 2 + 20],
    'rgb(214 190 134 / 0.9)',
    px * 0.5,
  );
  shade(c, wall, 'rgb(70 60 30 / 0.5)', px * 0.55);
  for (let i = 0; i < 26; i++) {
    const out = 38 + (i % 13) * 34;
    const side = i < 13 ? -1 : 1;
    const x = cx + side * (hw + out);
    const y = cy + side * 34 + Math.sin(i * 0.7) * 16;
    c.fillStyle = 'rgb(50 90 34 / 0.4)';
    c.beginPath();
    c.ellipse(x + 2, y + 3, 13, 10, i, 0, 7);
    c.fill();
    c.fillStyle = i % 2 ? '#d2cfbd' : '#c4c2b0';
    c.beginPath();
    c.ellipse(x, y, 12, 9, i, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 120; i++)
    daisy(c, r() * w, r() * h, 1.8 + r() * 1.3, ['#ffffff', '#ffd23d', '#ff9cc0'][i % 3] as string);
  const rim = c.createRadialGradient(cx, cy, h * 0.3, cx, cy, w * 0.52);
  rim.addColorStop(0, 'rgb(95 158 66 / 0)');
  rim.addColorStop(1, FAR);
  c.fillStyle = rim;
  c.fillRect(0, 0, w, h);
  return texture(canvas);
}
