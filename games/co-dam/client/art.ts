/** The textures, painted once: the board, the pieces' inlay, the stone table and the leaves' shade. */
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { SIZE } from '../server/game/model.js';

/** The board with its frame, in squares. */
export const BOARD = SIZE + 1.1;
/** How much of the table one stone texture covers, in squares. */
export const STONE_SPAN = 9;

const PEARL = ['#f4f1e4', '#d9efe6', '#f3dfe6', '#dfe6f5', '#f5ead0'];

/** A seeded random source, so everyone sees the same table. */
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

type Pen = CanvasRenderingContext2D;

function sheet(px: number, py = px) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = py;
  return { canvas, g: canvas.getContext('2d') as Pen };
}

function texture(canvas: HTMLCanvasElement) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

/** Long wavering lines of grain over a rectangle, along x or y. */
function grain(
  g: Pen,
  [x, y, w, h]: [number, number, number, number],
  {
    along,
    ink,
    strength,
    lines,
  }: { along: 'x' | 'y'; ink: string; strength: number; lines: number },
  rand: () => number,
) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = ink;
  const [long, wide] = along === 'x' ? [w, h] : [h, w];
  const drift = wide * 0.09;
  for (let i = 0; i < lines; i++) {
    const at = rand() * wide * 1.1 - wide * 0.05;
    g.globalAlpha = strength * (0.3 + rand() * 0.7);
    g.lineWidth = wide * (0.004 + rand() ** 2 * 0.022);
    g.beginPath();
    let [lastX, lastY] = [0, 0];
    for (let s = -1; s <= 5; s++) {
      const a = (long * s) / 4;
      const o = at + (rand() - 0.5) * drift;
      const [px, py] = along === 'x' ? [x + a, y + o] : [x + o, y + a];
      if (s >= 0) g.quadraticCurveTo(lastX, lastY, (lastX + px) / 2, (lastY + py) / 2);
      else g.moveTo(px, py);
      [lastX, lastY] = [px, py];
    }
    g.stroke();
  }
  g.restore();
}

/** One petal pointing up from the origin, `long` by `wide`. */
function petal(g: Pen, long: number, wide: number, from = 0) {
  g.beginPath();
  g.moveTo(0, -from);
  g.bezierCurveTo(wide, -from - long * 0.35, wide * 0.7, -from - long * 0.8, 0, -from - long);
  g.bezierCurveTo(-wide * 0.7, -from - long * 0.8, -wide, -from - long * 0.35, 0, -from);
  g.closePath();
}

const pearl = (rand: () => number) => PEARL[Math.floor(rand() * PEARL.length)] as string;

/** A flower of mother-of-pearl, each petal its own sheen. */
function flower(g: Pen, x: number, y: number, r: number, petals: number, rand: () => number) {
  g.save();
  g.translate(x, y);
  for (let i = 0; i < petals; i++) {
    g.fillStyle = pearl(rand);
    petal(g, r * 0.78, r * (2.3 / petals), r * 0.2);
    g.fill();
    g.rotate((Math.PI * 2) / petals);
  }
  g.fillStyle = '#e9c67a';
  g.beginPath();
  g.arc(0, 0, r * 0.15, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Jade and maple squares in a rosewood frame inlaid with brass and mother-of-pearl. */
export function boardTexture(px: number) {
  const { canvas, g } = sheet(px);
  const rand = dice(7);
  const unit = px / BOARD;
  const edge = ((BOARD - SIZE) / 2) * unit;

  g.fillStyle = '#5a2719';
  g.fillRect(0, 0, px, px);
  const wood = { ink: '#280c06', strength: 0.5, lines: 34 };
  for (const y of [0, px - edge]) grain(g, [0, y, px, edge], { ...wood, along: 'x' }, rand);
  for (const x of [0, px - edge])
    grain(g, [x, edge, edge, px - 2 * edge], { ...wood, along: 'y' }, rand);
  g.strokeStyle = 'rgba(25, 6, 3, 0.55)';
  g.lineWidth = unit * 0.02;
  for (const [x, y, dx, dy] of [
    [0, 0, 1, 1],
    [px, 0, -1, 1],
    [0, px, 1, -1],
    [px, px, -1, -1],
  ] as const) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx * edge, y + dy * edge);
    g.stroke();
  }

  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++) {
      const dark = (row + col) % 2 === 1;
      const [x, y] = [edge + col * unit, edge + row * unit];
      const tone = rand();
      g.fillStyle = dark
        ? `hsl(${152 + tone * 8} ${30 + tone * 6}% ${27 + tone * 4}%)`
        : `hsl(${38 + tone * 4} ${56 + tone * 8}% ${75 + tone * 5}%)`;
      g.fillRect(x, y, unit + 1, unit + 1);
      grain(
        g,
        [x, y, unit, unit],
        {
          along: (row + col * 3) % 4 < 2 ? 'x' : 'y',
          ink: dark ? '#0b2b1d' : '#a8742f',
          strength: dark ? 0.42 : 0.34,
          lines: 20,
        },
        rand,
      );
    }
  // Each square is let in on its own: a dark seam, and light on the edge that faces the sun.
  for (let i = 0; i <= SIZE; i++) {
    const at = edge + i * unit;
    for (const [ink, by] of [
      ['rgba(20, 12, 4, 0.55)', 0],
      ['rgba(255, 244, 214, 0.22)', unit * 0.02],
    ] as const) {
      g.strokeStyle = ink;
      g.lineWidth = unit * 0.02;
      g.beginPath();
      g.moveTo(at + by, edge);
      g.lineTo(at + by, px - edge);
      g.moveTo(edge, at + by);
      g.lineTo(px - edge, at + by);
      g.stroke();
    }
  }
  const line = (inset: number, width: number, ink: string) => {
    g.strokeStyle = ink;
    g.lineWidth = width * unit;
    g.strokeRect(inset, inset, px - inset * 2, px - inset * 2);
  };
  line(edge - unit * 0.05, 0.1, '#c9973f');
  line(edge - unit * 0.015, 0.02, 'rgba(60, 30, 5, 0.7)');
  line(edge - unit * 0.1, 0.02, 'rgba(255, 232, 170, 0.75)');
  line(unit * 0.07, 0.02, 'rgba(214, 160, 80, 0.55)');

  const mid = edge * 0.47;
  for (const [x, y] of [
    [mid, mid],
    [px - mid, mid],
    [mid, px - mid],
    [px - mid, px - mid],
  ] as const)
    flower(g, x, y, unit * 0.21, 8, rand);
  // A vine of pearl leaves along each side, meeting in a flower.
  for (let side = 0; side < 4; side++) {
    g.save();
    g.translate(px / 2, px / 2);
    g.rotate((side * Math.PI) / 2);
    g.translate(0, -px / 2 + mid);
    flower(g, 0, 0, unit * 0.18, 6, rand);
    for (const way of [-1, 1])
      for (let i = 0; i < 7; i++) {
        g.save();
        g.translate(way * unit * (0.34 + i * 0.17), 0);
        g.rotate(way * (Math.PI / 2) + (i % 2 ? 0.6 : -0.6));
        g.fillStyle = pearl(rand);
        petal(g, unit * (0.2 - i * 0.012), unit * 0.045);
        g.fill();
        g.restore();
      }
    g.restore();
  }
  return texture(canvas);
}

/** The top of a piece: ebony inlaid with pearl, or bone inlaid with rosewood. */
export function discTexture(side: 'b' | 'w') {
  const px = 512;
  const { canvas, g } = sheet(px);
  const rand = dice(side === 'b' ? 11 : 23);
  const dark = side === 'b';
  g.fillStyle = dark ? '#241d1c' : '#eadcbc';
  g.fillRect(0, 0, px, px);
  grain(
    g,
    [0, 0, px, px],
    { along: 'x', ink: dark ? '#000000' : '#a5803f', strength: dark ? 0.5 : 0.24, lines: 60 },
    rand,
  );
  g.translate(px / 2, px / 2);
  const r = px / 2;
  const ring = (at: number, wide: number, ink: string) => {
    g.strokeStyle = ink;
    g.lineWidth = wide * r;
    g.beginPath();
    g.arc(0, 0, at * r, 0, Math.PI * 2);
    g.stroke();
  };
  const ink = dark ? '#d8a548' : '#8c2f20';
  ring(0.715, 0.035, ink);
  ring(0.755, 0.02, dark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(110, 70, 20, 0.4)');
  for (let i = 0; i < 12; i++) {
    g.fillStyle = dark ? pearl(rand) : ink;
    petal(g, r * 0.3, r * 0.085, r * 0.34);
    g.fill();
    g.rotate(Math.PI / 6);
  }
  g.rotate(Math.PI / 12);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = dark ? '#d8a548' : '#c98a3a';
    g.beginPath();
    g.arc(0, -r * 0.6, r * 0.026, 0, Math.PI * 2);
    g.fill();
    g.rotate(Math.PI / 6);
  }
  ring(0.27, 0.03, ink);
  g.fillStyle = ink;
  g.beginPath();
  g.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  g.fill();
  return texture(canvas);
}

/** Terrazzo, the polished stone of a park table: chips of marble in cement. It repeats. */
export function stoneTexture(px: number) {
  const { canvas, g } = sheet(px);
  const rand = dice(31);
  g.fillStyle = '#9d9580';
  g.fillRect(0, 0, px, px);
  const chips = ['#b9b29c', '#d6cfba', '#6d6a5d', '#a4745a', '#54584f', '#c4b48c', '#7e8f80'];
  const wrapped = (x: number, y: number, r: number, draw: () => void) => {
    for (const ox of [0, x < r ? px : x > px - r ? -px : 0].filter((v, i) => !i || v))
      for (const oy of [0, y < r ? px : y > px - r ? -px : 0].filter((v, i) => !i || v)) {
        g.save();
        g.translate(x + ox, y + oy);
        draw();
        g.restore();
      }
  };
  for (let i = 0; i < 2600; i++) {
    const r = px * (0.0016 + rand() ** 3 * 0.0125);
    const corners = 4 + Math.floor(rand() * 4);
    const turn = rand() * 6.3;
    const reach = Array.from({ length: corners }, () => 0.6 + rand() * 0.4);
    const ink = chips[Math.floor(rand() * chips.length)] as string;
    const alpha = 0.45 + rand() * 0.5;
    wrapped(rand() * px, rand() * px, r, () => {
      g.globalAlpha = alpha;
      g.fillStyle = ink;
      g.beginPath();
      for (const [n, k] of reach.entries()) {
        const a = turn + (n / corners) * Math.PI * 2;
        g.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
      }
      g.closePath();
      g.fill();
    });
  }
  const t = texture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Sun through a tree: white where it comes through, dark under the leaves, soft. It repeats. */
export function leafTexture() {
  const big = sheet(768);
  const { g } = big;
  const rand = dice(5);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 768, 768);
  const twigs = Array.from({ length: 15 }, () => ({
    x: rand() * 768,
    y: rand() * 768,
    a: rand() * 6.3,
    long: 120 + rand() * 150,
  }));
  for (const twig of twigs)
    for (const ox of [-768, 0, 768])
      for (const oy of [-768, 0, 768]) {
        const leafy = dice(1 + Math.floor(twig.x * 100));
        g.save();
        g.translate(twig.x + ox, twig.y + oy);
        g.rotate(twig.a);
        g.fillStyle = '#000';
        g.fillRect(0, -2, twig.long, 4);
        for (let d = 10; d < twig.long; d += 17)
          for (const way of [-1, 1]) {
            g.save();
            g.translate(d, 0);
            g.rotate(way * (0.9 + leafy() * 0.6) + Math.PI / 2);
            g.globalAlpha = 0.75 + leafy() * 0.25;
            petal(g, 48 + leafy() * 26, 15 + leafy() * 6);
            g.fill();
            g.restore();
          }
        g.restore();
      }
  // Drawn small and stretched over the table, it blurs like a shadow cast from high up.
  const half = sheet(384);
  half.g.drawImage(big.canvas, 0, 0, 384, 384);
  const small = sheet(192);
  small.g.drawImage(half.canvas, 0, 0, 192, 192);
  const t = new CanvasTexture(small.canvas);
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
