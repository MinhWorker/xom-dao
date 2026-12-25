/**
 * The lacquer: tiles laid with eggshell, gold leaf and mother of pearl, the tray, and the pond painted
 * around it. Everything is drawn once per window size; `scene.ts` only moves the pictures.
 */
import { SIDE } from '../server/game/model.js';
import { cellSpot, type Layout } from './layout.js';

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

export const GOLD = '#e2b04a';
const NIGHT = '#170c09';

/** A seeded random source, so that a picture looks the same each time it is painted. */
export function seeded(seed: number): Rand {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return [canvas, canvas.getContext('2d') as Ctx];
}

/** Broken pieces laid side by side over `size` × `size`, each in the colour that `tone` picks. */
function mosaic(ctx: Ctx, size: number, n: number, gap: number, rand: Rand, tone: () => string) {
  const step = size / n;
  const points = Array.from({ length: n + 1 }, (_, y) =>
    Array.from({ length: n + 1 }, (_, x) => ({
      x: (x + (rand() - 0.5) * 0.85) * step,
      y: (y + (rand() - 0.5) * 0.85) * step,
    })),
  );
  const piece = (...corners: ({ x: number; y: number } | undefined)[]) => {
    const all = corners.filter((p) => p !== undefined);
    const cx = all.reduce((sum, p) => sum + p.x, 0) / all.length;
    const cy = all.reduce((sum, p) => sum + p.y, 0) / all.length;
    ctx.beginPath();
    for (const p of all) {
      const far = Math.hypot(p.x - cx, p.y - cy) || 1;
      const k = Math.max(0, 1 - gap / far);
      ctx.lineTo(cx + (p.x - cx) * k, cy + (p.y - cy) * k);
    }
    ctx.closePath();
    ctx.fillStyle = tone();
    ctx.fill();
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = points[y]?.[x];
      const b = points[y]?.[x + 1];
      const c = points[y + 1]?.[x + 1];
      const d = points[y + 1]?.[x];
      if (rand() < 0.45) piece(a, b, c, d);
      else if (rand() < 0.5) {
        piece(a, b, c);
        piece(a, c, d);
      } else {
        piece(a, b, d);
        piece(b, c, d);
      }
    }
}

const mixTone = (rand: Rand, h: number, s: number, l: number, dh: number, dl: number) => () =>
  `hsl(${h + (rand() - 0.5) * dh} ${s}% ${l + (rand() - 0.5) * dl}%)`;

/** A leaf or petal from the origin up to (0, -len). */
function blade(ctx: Ctx, len: number, wide: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-wide, -len * 0.3, -wide * 0.8, -len * 0.75, 0, -len);
  ctx.bezierCurveTo(wide * 0.8, -len * 0.75, wide, -len * 0.3, 0, 0);
  ctx.closePath();
}

function at(ctx: Ctx, x: number, y: number, turn: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  draw();
  ctx.restore();
}

/** What is inlaid behind each number, on a tile 100 wide; the middle belongs to the number. */
const MOTIFS: Record<number, (ctx: Ctx, rand: Rand) => void> = {
  2(ctx) {
    for (const [x, y, turn, len] of [
      [104, 104, -0.75, 58],
      [104, 104, -0.25, 44],
      [104, 104, -1.3, 46],
      [-4, -4, 2.4, 46],
      [-4, -4, 1.85, 36],
    ] as const)
      at(ctx, x, y, turn, () => {
        blade(ctx, len, 8);
        ctx.fill();
      });
  },
  3(ctx) {
    const fish = (x: number, y: number, turn: number, k: number) =>
      at(ctx, x, y, turn, () => {
        ctx.scale(k, k);
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 7, 0, 0, 7);
        ctx.fill();
        for (const side of [-1, 1])
          at(ctx, 10, 0, Math.PI / 2 + side * 0.5, () => {
            blade(ctx, 19, 6);
            ctx.fill();
          });
      });
    fish(66, 84, 0.2, 1);
    fish(32, 14, Math.PI + 0.25, 0.8);
  },
  4(ctx) {
    for (let i = -3; i <= 3; i++)
      at(ctx, 50, 104, i * 0.42, () => {
        blade(ctx, 40 - Math.abs(i) * 2, 9);
        ctx.fill();
        ctx.stroke();
      });
  },
  5(ctx) {
    ctx.lineWidth = 1.7;
    for (let row = 0; row < 3; row++)
      for (let i = -1; i < 6; i++)
        for (const r of [13, 8.5, 4]) {
          ctx.beginPath();
          ctx.arc(i * 26 + (row % 2) * 13, 78 + row * 11, r, Math.PI, 0);
          ctx.stroke();
        }
  },
  6(ctx) {
    ctx.lineWidth = 2.2;
    const cloud = (x: number, y: number, k: number) =>
      at(ctx, x, y, 0, () => {
        ctx.scale(k, 1);
        ctx.beginPath();
        ctx.moveTo(-30, 8);
        ctx.lineTo(24, 8);
        ctx.arc(24, 0, 8, Math.PI / 2, -Math.PI / 2, true);
        ctx.arc(8, -4, 9, 0, Math.PI, true);
        ctx.arc(-9, -1, 7, -0.4, Math.PI, true);
        ctx.arc(-22, 4, 5, -0.4, Math.PI, true);
        ctx.stroke();
      });
    cloud(66, 86, 1);
    cloud(28, 15, -0.9);
  },
  7(ctx) {
    for (const [x, wide] of [
      [9, 7],
      [21, 4],
      [90, 7],
    ] as const)
      for (let y = -6; y < 104; y += 27) {
        ctx.beginPath();
        ctx.roundRect(x - wide / 2, y + (x % 5) * 3, wide, 25, 2);
        ctx.fill();
      }
    for (const turn of [-0.9, -1.5, -2.1])
      at(ctx, 90, 24, turn, () => {
        blade(ctx, 27, 4.5);
        ctx.fill();
      });
  },
  8(ctx) {
    ctx.lineWidth = 1.6;
    const pad = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.stroke();
      for (let i = 0; i < 14; i++) {
        const turn = (i / 14) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(turn) * r * 0.16, y + Math.sin(turn) * r * 0.16);
        ctx.lineTo(x + Math.cos(turn) * r * 0.9, y + Math.sin(turn) * r * 0.9);
        ctx.stroke();
      }
    };
    pad(88, 88, 32);
    pad(10, 12, 24);
  },
  9(ctx, rand) {
    ctx.beginPath();
    ctx.arc(82, 19, 14, 0, 7);
    ctx.fill();
    for (let i = 0; i < 26; i++) {
      const y = rand() < 0.5 ? rand() * 24 : 76 + rand() * 24;
      ctx.beginPath();
      ctx.arc(rand() * 100, y, 0.7 + rand() * 1.3, 0, 7);
      ctx.fill();
    }
    ctx.lineWidth = 1.7;
    for (const y of [82, 89, 96]) {
      ctx.beginPath();
      for (let x = -4; x <= 104; x += 4) ctx.lineTo(x, y + Math.sin(x / 9 + y) * 2);
      ctx.stroke();
    }
  },
  10(ctx) {
    ctx.lineWidth = 1.5;
    for (const r of [45, 41, 30]) {
      ctx.beginPath();
      ctx.arc(50, 50, r, 0, 7);
      ctx.stroke();
    }
    for (let i = 0; i < 28; i++)
      at(ctx, 50, 50, (i / 28) * Math.PI * 2, () => {
        ctx.beginPath();
        ctx.moveTo(-3, -32);
        ctx.lineTo(0, -39.5);
        ctx.lineTo(3, -32);
        ctx.fill();
      });
  },
};

interface Look {
  ground: string;
  /** The edge under the tile. */
  side: string;
  ink: string;
  inlay: string;
  inlaid: number;
}
const LOOKS: Record<number, Look> = {
  1: { ground: '#f0e4c9', side: '#9c8560', ink: '#3b1a10', inlay: '', inlaid: 0 },
  2: { ground: '#e6c98d', side: '#94702f', ink: '#3b1a10', inlay: '#a5671f', inlaid: 0.6 },
  3: { ground: '#d08a34', side: '#7a4510', ink: '#2a0f07', inlay: '#a62a14', inlaid: 0.75 },
  4: { ground: '#8a4418', side: '#431d08', ink: '#ffe3a3', inlay: '#e09a45', inlaid: 0.55 },
  5: { ground: '#c4301d', side: '#6b130b', ink: '#ffe6ac', inlay: '#f2b054', inlaid: 0.62 },
  6: { ground: '#8c1420', side: '#45070d', ink: '#ffdf9a', inlay: '#e2a549', inlaid: 0.65 },
  7: { ground: '#5a7032', side: '#2a3714', ink: '#fff0be', inlay: '#c9cf74', inlaid: 0.55 },
  8: { ground: '#1f5b48', side: '#0b2c22', ink: '#ffeab0', inlay: '#8fc08a', inlaid: 0.55 },
  9: { ground: '#24407a', side: '#0e1c3d', ink: '#ffeab0', inlay: '#d9c078', inlaid: 0.7 },
  10: { ground: '#1d1310', side: '#000000', ink: '#ffd773', inlay: '#d9a441', inlaid: 0.85 },
  11: { ground: '#c98a1d', side: '#7a4a08', ink: '#8c1410', inlay: '', inlaid: 0 },
};
const PEARL: Look = { ground: '#14181f', side: '#05070a', ink: '#fff6dc', inlay: '', inlaid: 0 };
const lookOf = (tile: number) => LOOKS[tile] ?? PEARL;

/** The colour of the dust that a tile throws up when it is made. */
export const dustOf = (tile: number) => (tile > 11 ? '#c9e6e4' : tile < 3 ? '#fff4da' : GOLD);

/** How much of the tile's side a number's digits may take, by how many there are. */
const DIGITS = [0, 0.62, 0.56, 0.44, 0.345, 0.285, 0.24];

/** One tile, `size` wide and a little taller for its edge. */
export function paintTile(tile: number, size: number): HTMLCanvasElement {
  const depth = size * 0.055;
  const [canvas, ctx] = sheet(size, size);
  const rand = seeded(tile * 97 + 13);
  const look = lookOf(tile);
  const face = size - depth;
  const round = size * 0.11;
  ctx.fillStyle = look.side;
  ctx.beginPath();
  ctx.roundRect(0, depth, size, face, round);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, size, face, round);
  ctx.clip();
  ctx.fillStyle = look.ground;
  ctx.fillRect(0, 0, size, size);
  if (tile === 1) {
    ctx.fillStyle = '#a58c64';
    ctx.fillRect(0, 0, size, size);
    mosaic(ctx, size, 8, size * 0.005, rand, mixTone(rand, 42, 56, 88, 6, 7));
  } else if (tile === 11) {
    ctx.fillStyle = '#9a5f12';
    ctx.fillRect(0, 0, size, size);
    mosaic(ctx, size, 4, size * 0.004, rand, mixTone(rand, 43, 78, 58, 7, 13));
  } else if (tile > 11) {
    const hue = 175 + (tile - 12) * 46;
    mosaic(ctx, size, 6, size * 0.007, rand, mixTone(rand, hue, 36, 48, 130, 22));
    const dark = ctx.createRadialGradient(size / 2, face / 2, 0, size / 2, face / 2, size * 0.52);
    dark.addColorStop(0, 'rgb(12 16 24 / 0.86)');
    dark.addColorStop(0.62, 'rgb(12 16 24 / 0.66)');
    dark.addColorStop(1, 'rgb(12 16 24 / 0)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, size, size);
  } else {
    // Layers rubbed through: patches of the colour below show.
    for (let i = 0; i < 16; i++) {
      const r = size * (0.12 + rand() * 0.25);
      const x = rand() * size;
      const y = rand() * size;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, r);
      const light = rand() < 0.5;
      patch.addColorStop(0, light ? 'rgb(255 205 130 / 0.13)' : 'rgb(40 5 0 / 0.16)');
      patch.addColorStop(1, light ? 'rgb(255 205 130 / 0)' : 'rgb(40 5 0 / 0)');
      ctx.fillStyle = patch;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const motif = MOTIFS[tile];
  if (motif) {
    ctx.save();
    ctx.scale(size / 100, face / 100);
    ctx.globalAlpha = look.inlaid;
    ctx.fillStyle = look.inlay;
    ctx.strokeStyle = tile === 4 ? look.ground : look.inlay;
    ctx.lineWidth = 1.4;
    motif(ctx, rand);
    ctx.restore();
  }
  const gloss = ctx.createLinearGradient(0, 0, size * 0.35, face);
  gloss.addColorStop(0, 'rgb(255 255 255 / 0.26)');
  gloss.addColorStop(0.42, 'rgb(255 255 255 / 0.05)');
  gloss.addColorStop(0.43, 'rgb(255 255 255 / 0)');
  gloss.addColorStop(1, 'rgb(0 0 0 / 0.14)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  ctx.strokeStyle = tile >= 10 ? '#ffd773' : 'rgb(255 236 190 / 0.38)';
  ctx.lineWidth = size * (tile >= 10 ? 0.022 : 0.012);
  const inset = ctx.lineWidth / 2;
  ctx.beginPath();
  ctx.roundRect(inset, inset, size - 2 * inset, face - 2 * inset, round - inset);
  ctx.stroke();

  const text = String(2 ** tile);
  ctx.font = `400 ${size * (DIGITS[text.length] ?? 0.2)}px "Yeseva One", serif`;
  ctx.textAlign = 'center';
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ctx.measureText(text);
  const y = face / 2 + (up - down) / 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = look.ground;
  ctx.lineWidth = size * 0.05;
  if (tile > 1 && tile < 11) ctx.strokeText(text, size / 2, y);
  if (tile === 11) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = size * 0.035;
    ctx.strokeText(text, size / 2, y);
  }
  ctx.fillStyle = look.ink;
  ctx.fillText(text, size / 2, y);
  return canvas;
}

/** The tray with its empty cells, `ratio` device px to a CSS px. */
export function paintTray(layout: Layout, ratio: number): HTMLCanvasElement {
  const { w } = layout.tray;
  const [canvas, ctx] = sheet(w * ratio, w * ratio);
  ctx.scale(ratio, ratio);
  const round = layout.cell * 0.17;
  ctx.fillStyle = '#6b150d';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, w, round);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const rand = seeded(41);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgb(226 176 74 / ${0.08 + rand() * 0.4})`;
    const s = w * 0.002 + rand() * w * 0.005;
    ctx.fillRect(rand() * w, rand() * w, s, s * (0.5 + rand()));
  }
  ctx.restore();
  const inner = layout.frame;
  ctx.fillStyle = '#0f0705';
  ctx.beginPath();
  ctx.roundRect(inner, inner, w - 2 * inner, w - 2 * inner, round * 0.8);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.stroke();
  for (let i = 0; i < SIDE * SIDE; i++) {
    const { x, y } = cellSpot(layout, i);
    const well = ctx.createLinearGradient(0, y, 0, y + layout.cell);
    well.addColorStop(0, '#1d0d09');
    well.addColorStop(1, '#34180f');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.roundRect(x, y, layout.cell, layout.cell, layout.cell * 0.11);
    ctx.fill();
  }
  return canvas;
}

function lotus(ctx: Ctx, x: number, y: number, r: number, turn: number, open: number) {
  const petal = (angle: number, len: number, wide: number, tip: string) =>
    at(ctx, 0, 0, angle, () => {
      const paint = ctx.createLinearGradient(0, 0, 0, -len);
      paint.addColorStop(0, '#fff3d8');
      paint.addColorStop(0.45, '#f3d9b8');
      paint.addColorStop(1, tip);
      ctx.fillStyle = paint;
      blade(ctx, len, wide);
      ctx.fill();
      ctx.stroke();
    });
  at(ctx, x, y, turn, () => {
    ctx.strokeStyle = 'rgb(138 42 24 / 0.75)';
    ctx.lineWidth = Math.max(1, r * 0.018);
    for (const i of [-3, 3, -2, 2, -1, 1, 0])
      petal(i * 0.4 * open, r * (1 - Math.abs(i) * 0.04), r * 0.27, '#b32a1c');
    for (const i of [-2.5, 2.5, -1.5, 1.5, -0.5, 0.5])
      petal(i * 0.5 * open, r * (0.74 - Math.abs(i) * 0.03), r * 0.25, '#d2523a');
  });
}

/** A lotus leaf seen at a slant. */
function pad(ctx: Ctx, x: number, y: number, r: number, turn: number, tone: string, vein: string) {
  at(ctx, x, y, turn, () => {
    ctx.scale(1, 0.46);
    const paint = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    paint.addColorStop(0, tone);
    paint.addColorStop(1, '#10261c');
    ctx.fillStyle = paint;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const k = r * (1 + Math.sin(a * 7) * 0.025 + Math.sin(a * 3 + 1) * 0.03);
      ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(1, r * 0.018);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.08, Math.sin(a) * r * 0.08);
      ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      ctx.stroke();
    }
  });
}

function stem(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bend: number,
  wide: number,
) {
  ctx.strokeStyle = '#7c7a3a';
  ctx.lineWidth = wide;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1);
  ctx.stroke();
}

/** The painting that the tray lies on: a lotus pond under a moon of gold leaf. */
export function paintPond(ctx: Ctx, w: number, h: number, layout: Layout) {
  const rand = seeded(2048);
  const base = ctx.createRadialGradient(
    w * 0.55,
    h * 0.42,
    0,
    w * 0.55,
    h * 0.42,
    Math.hypot(w, h) * 0.62,
  );
  base.addColorStop(0, '#5e1a10');
  base.addColorStop(0.5, '#35110b');
  base.addColorStop(1, NIGHT);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const unit = Math.min(w, h);
  for (let i = 0; i < 34; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = unit * (0.1 + rand() * 0.3);
    const patch = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() < 0.5 ? '176 52 24' : '12 5 4';
    patch.addColorStop(0, `rgb(${tone} / 0.17)`);
    patch.addColorStop(1, `rgb(${tone} / 0)`);
    ctx.fillStyle = patch;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  const { tray, tall, sums, tools } = layout;
  const right = tray.x + tray.w;
  const room = w - right;
  const moon = tall
    ? { x: w * 0.24, y: sums.y * 0.52, r: Math.min(unit * 0.15, sums.y * 0.4) }
    : { x: right + room * 0.46, y: h * 0.36, r: Math.min(room * 0.36, h * 0.2) };
  ctx.save();
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, 7);
  ctx.clip();
  ctx.translate(moon.x - moon.r * 1.3, moon.y - moon.r * 1.3);
  ctx.fillStyle = '#a56d1c';
  ctx.fillRect(0, 0, moon.r * 2.6, moon.r * 2.6);
  mosaic(ctx, moon.r * 2.6, 10, moon.r * 0.005, rand, mixTone(rand, 42, 66, 54, 5, 9));
  ctx.restore();

  // Gold flakes drift across in a band, thicker near the moon.
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const along = moon.y + (x - moon.x) * -0.18;
    const y = along + (rand() + rand() + rand() - 1.5) * h * 0.55;
    const s = unit * (0.0012 + rand() ** 3 * 0.007);
    ctx.fillStyle = `rgb(${rand() < 0.8 ? '226 176 74' : '244 220 160'} / ${0.15 + rand() * 0.6})`;
    at(ctx, x, y, rand() * 3, () => ctx.fillRect(0, 0, s, s * (0.5 + rand())));
  }

  // Ripples.
  ctx.lineWidth = Math.max(1, unit * 0.0022);
  for (let i = 0; i < 26; i++) {
    const y = h * (0.7 + rand() * 0.3);
    const x = rand() * w;
    const long = w * (0.03 + rand() * 0.09);
    ctx.strokeStyle = `rgb(226 176 74 / ${0.1 + rand() * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(x - long, y);
    ctx.quadraticCurveTo(x, y + unit * 0.006, x + long, y);
    ctx.stroke();
  }

  const free = h - tools.y - tools.h;
  const blooms = !tall || free > unit * 0.26;
  const k = !tall
    ? Math.min(room * 0.42, h * 0.24)
    : Math.min(unit * 0.2, blooms ? free / 2.45 : unit * 0.14);
  const bed = tall ? w * 0.8 : right + room * 0.5;
  const wide = Math.max(1.5, k * 0.035);
  const vein = 'rgb(201 178 92 / 0.6)';
  if (blooms) {
    stem(ctx, bed - k * 0.1, h * 1.02, bed - k * 0.32, h - k * 1.75, k * 0.3, wide);
    stem(ctx, bed + k * 0.5, h * 1.02, bed + k * 0.72, h - k * 1.12, k * 0.2, wide);
  }
  pad(ctx, bed + k * 0.55, h - k * 0.62, k * 0.95, 0.12, '#3f6b3c', vein);
  pad(ctx, bed - k * 0.75, h - k * 0.3, k * 0.9, -0.1, '#2f5b41', vein);
  if (blooms) {
    lotus(ctx, bed - k * 0.32, h - k * 1.6, k * 0.78, -0.08, 1);
    lotus(ctx, bed + k * 0.72, h - k * 1.08, k * 0.42, 0.22, 0.42);
  }
  const far = tall ? w * 0.12 : tray.x * 0.42;
  const l = tall ? k * 0.8 : Math.min(k, tray.x * 0.42);
  pad(ctx, far - l * 0.3, h - l * 0.15, l * 1.15, 0.06, '#2b5239', vein);
  pad(ctx, far + l * 0.95, h + l * 0.1, l * 0.8, -0.1, '#3a6238', vein);
}
